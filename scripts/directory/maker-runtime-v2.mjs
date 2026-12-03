import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const FLOW = '__Host-suede-maker-flow';
const SESSION = '__Host-suede-maker-session';
const FLOW_TTL = 600;
const SESSION_TTL = 900;
const allowedListing = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const opaque = /^[A-Za-z0-9_-]{43}$/;
const makeOpaque = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value).digest('base64url');
const validUser = value => Number.isSafeInteger(value) && value > 0;
const httpPath = '/api/maker';
const noStore = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

function cookieLine(name, value, ttl) {
  return `${name}=${value}; Path=/; Max-Age=${ttl}; Secure; HttpOnly; SameSite=Lax`;
}
function readCookie(request, key) {
  const matches = (request.headers.get('Cookie') || '').split(';').map(part => part.trim()).filter(part => part.startsWith(key + '='));
  const value = matches[0]?.slice(key.length + 1) || '';
  return matches.length === 1 && opaque.test(value) ? value : '';
}
function error(status, code, cookies = []) {
  const response = Response.json({ error: code }, { status, headers: noStore });
  for (const line of cookies) response.headers.append('Set-Cookie', line);
  return response;
}
function redirect(location, ...cookies) {
  const response = new Response(null, { status: 303, headers: { ...noStore, Location: location } });
  for (const line of cookies) response.headers.append('Set-Cookie', line);
  return response;
}
async function boundedJson(request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' || !request.body) throw 0;
  const reader = request.body.getReader();
  let bytes = 0;
  const chunks = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 8192) { void reader.cancel(); throw 0; }
    chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function githubRepository(path, fetcher, reportMove=false) {
  const response = await fetcher('https://api.github.com/'+path, {
    headers:{Accept:'application/vnd.github+json'},redirect:reportMove?'manual':'error',signal:AbortSignal.timeout(3500),
  });
  // Do not follow Location. A bound repository may be rechecked via a fixed immutable-ID endpoint.
  if(reportMove && [301,302,307,308].includes(response.status)) return {moved:true};
  if(response.status===404 || response.status===410)return null;
  if(!response.ok)throw new Error('GitHub repository lookup unavailable');
  return response.json();
}
export async function fetchPublicMakerRepository(fullName, fetcher = fetch, { reportMove=false } = {}) {
  const parts=fullName.split('/');
  if(parts.length!==2 || parts.some(part=>!/^[\w.-]+$/.test(part) || part==='.' || part==='..'))return null;
  return githubRepository('repos/'+parts.map(encodeURIComponent).join('/'),fetcher,reportMove);
}
export async function fetchMakerRepositoryById(id,fetcher=fetch) {
  if(!validUser(id))return null;
  return githubRepository('repositories/'+id,fetcher);
}

// Only the OAuth callback has the GitHub token. Bind the observation to the
// same catalog listing and immutable GitHub IDs on both sides of consent.
async function verifyOrgAdmin(flow, userId, token, service, store, fetcher) {
  const target = await service.organizationTarget(flow.listingId);
  if (!target || target.repositoryId !== flow.orgTarget.repositoryId || target.ownerId !== flow.orgTarget.ownerId
    || target.listingId !== flow.listingId) return null;
  const membership = await fetcher('https://api.github.com/user/memberships/orgs/' + encodeURIComponent(target.organization), {
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token },
    redirect: 'error', signal: AbortSignal.timeout(3500),
  });
  if (!membership.ok) return null;
  const { state, role, user, organization } = await membership.json();
  if (user?.id !== userId || organization?.id !== target.ownerId
    || !['active', 'pending'].includes(state) || !['admin', 'member', 'billing_manager'].includes(role)) return null;
  const proof = { listingId: flow.listingId, userId, repositoryId: target.repositoryId, ownerId: target.ownerId };
  const active = state === 'active' && role === 'admin';
  const recorded = await store.recordOrgAdmin(proof, active);
  return active && recorded === true ? proof : null;
}

/**
 * Server-only Request/Response handler for Vercel /api/maker. Never instantiate
 * with an in-memory or client-accessible adapter. consumeFlow must be atomic.
 * Durable adapter methods receive digests, not raw cookies; values have expiresAt (ms).
 */
export function createMakerRuntime({ enabled, site, origin, clientId, clientSecret, store, makeService, fetch: fetcher = fetch, now = Date.now } = {}) {
  let base;
  try { base = new URL(origin); } catch { /* disabled */ }
  if (enabled !== true || site !== 'directory' || base?.protocol !== 'https:' || base?.origin !== origin
    || base.hostname === 'skills.suedeai.ai' || typeof clientId !== 'string' || !clientId.trim()
    || typeof clientSecret !== 'string' || !clientSecret.trim() || store?.durable !== true || typeof makeService !== 'function'
    || ['saveFlow', 'consumeFlow', 'saveSession', 'readSession', 'deleteSession'].some(key => typeof store[key] !== 'function')) {
    return async () => error(503, 'maker_unavailable');
  }
  const readSession = async session => {
    if (typeof session !== 'string' || !opaque.test(session)) return null;
    const record = await store.readSession(hash(session));
    return validUser(record?.userId) && record.expiresAt > now() ? record : null;
  };
  const user = async session => (await readSession(session))?.userId ?? null;
  const sessionOrgAdmin = async (session, proof) => {
    const record = await readSession(session);
    const bound = record?.orgAdmin;
    return Boolean(bound && record.userId === proof.userId && bound.userId === proof.userId
      && bound.listingId === proof.listingId && bound.repositoryId === proof.repositoryId && bound.ownerId === proof.ownerId);
  };
  const service = makeService({ user, sessionOrgAdmin, repository: (name,opts) => fetchPublicMakerRepository(name,fetcher,opts), repositoryById: id=>fetchMakerRepositoryById(id,fetcher) });
  if (!service) return async () => error(503, 'maker_unavailable');
  const callbackUri = origin + httpPath + '/?action=callback';
  const knownErrors = { sign_in_required: 401, listing_not_found: 404, ownership_not_verified: 403, organization_verification_required: 403, listing_already_claimed: 409,
    edit_conflict: 409, recovery_conflict: 409, invalid_posts: 400, invalid_request: 400, nothing_to_withdraw: 409, already_pending: 409, stale_request: 409, moderator_required: 403, self_review_forbidden: 403, invalid_profile: 400, invalid_decision: 400, stale_revision: 409 };
  const post = ['claim', 'submit', 'review', 'ask', 'resolve-request', 'withdraw', 'recover', 'logout'];
  return async request => {
    const address = new URL(request.url);
    if (address.origin !== origin || !([httpPath, httpPath + '/'].includes(address.pathname))) return error(404, 'not_found');
    const action = address.searchParams.get('action') || '';
    if (![...post, 'sign-in', 'callback', 'listing', 'review-queue', 'inbox'].includes(action)) return error(404, 'not_found');
    if (request.method !== (post.includes(action) ? 'POST' : 'GET')) return error(405, 'method_not_allowed');
    if (post.includes(action) && request.headers.get('Origin') !== origin) return error(403, 'origin_required');
    const id = address.searchParams.get('id') || '';
    const validId = id.length <= 100 && allowedListing.test(id);
    const session = readCookie(request, SESSION);
    try {
      if (action === 'sign-in') {
        const state = makeOpaque();
        const verifier = makeOpaque();
        const verifyOrg = address.searchParams.get('verify') === 'org';
        if (verifyOrg && !validId) return error(404, 'listing_not_found');
        const initiatingUser = verifyOrg ? await user(session) : null;
        if (verifyOrg && !initiatingUser) return redirect('/maker/?id=' + id);
        const orgTarget = verifyOrg ? await service.organizationTarget(id) : null;
        if (verifyOrg && !orgTarget) return error(403, 'ownership_not_verified');
        await store.saveFlow(hash(state), { verifier, listingId: validId ? id : '', ...(orgTarget && { orgTarget, initiatingUser }), expiresAt: now() + FLOW_TTL * 1000 });
        const github = new URL('https://github.com/login/oauth/authorize');
        github.search = new URLSearchParams({ client_id: clientId, redirect_uri: callbackUri, state, code_challenge_method: 'S256', code_challenge: hash(verifier), prompt: 'select_account' }).toString();
        if (verifyOrg) github.searchParams.set('scope', 'read:org');
        return redirect(github.href, cookieLine(FLOW, state, FLOW_TTL));
      }
      if (action === 'callback') {
        const state = address.searchParams.get('state') || '', binding = readCookie(request, FLOW), code = address.searchParams.get('code') || '';
        const clear = cookieLine(FLOW, '', 0);
        // A cancelled, expired or failed GitHub sign-in returns the maker to the workspace with a
        // fixed notice instead of a raw JSON error page. Nothing from GitHub's response is echoed.
        const failed = (listingId = '', org = false) => redirect('/maker/?' + new URLSearchParams({
          ...(typeof listingId === 'string' && listingId.length <= 100 && allowedListing.test(listingId) ? { id: listingId } : {}),
          ...(org ? { org: 'unverified' } : { signin: 'failed' }),
        }), clear);
        if (!binding || !opaque.test(state) || !timingSafeEqual(Buffer.from(state), Buffer.from(binding))) return failed();
        const flow = await store.consumeFlow(hash(state));
        const listingId = flow?.listingId;
        const callbackFailed = () => failed(listingId, Boolean(flow?.orgTarget));
        if (!flow || !(flow.expiresAt > now()) || !opaque.test(flow.verifier) || !code || code.length > 512) return callbackFailed();
        try {
          if (flow.orgTarget && await user(session) !== flow.initiatingUser) return callbackFailed();
          const token = await fetcher('https://github.com/login/oauth/access_token', {
            method: 'POST', headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8000),
            body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: callbackUri, code_verifier: flow.verifier }),
          });
          if (!token.ok) return callbackFailed();
          const creds = await token.json();
          // GitHub may remember an earlier read:org grant on an ordinary sign-in.
          if (!['', 'read:org'].includes(creds.scope) || (flow.orgTarget && creds.scope !== 'read:org')
            || creds.token_type !== 'bearer' || typeof creds.access_token !== 'string' || !/^[\w-]{1,512}$/.test(creds.access_token)) return callbackFailed();
          const identity = await fetcher('https://api.github.com/user', {
            headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + creds.access_token },
            redirect: 'error', signal: AbortSignal.timeout(8000),
          });
          if (!identity.ok) return callbackFailed();
          const { id: userId } = await identity.json();
          if (!validUser(userId) || (flow.orgTarget && userId !== flow.initiatingUser)) return callbackFailed();
          const orgAdmin = flow.orgTarget ? await verifyOrgAdmin(flow, userId, creds.access_token, service, store, fetcher) : null;
          if (flow.orgTarget && !orgAdmin) return callbackFailed();
          if (session) await store.deleteSession(hash(session));
          const fresh = makeOpaque();
          await store.saveSession(hash(fresh), { userId, ...(orgAdmin && { orgAdmin }), expiresAt: now() + SESSION_TTL * 1000 });
          const returnId = typeof listingId === 'string' && listingId.length <= 100 && allowedListing.test(listingId) ? '?id=' + listingId : '';
          return redirect('/maker/' + returnId + (orgAdmin ? '&org=verified' : ''), clear, cookieLine(SESSION, fresh, SESSION_TTL));
        } catch {
          return callbackFailed();
        }
      }
      if (action === 'logout') {
        if (session) await store.deleteSession(hash(session));
        return new Response(null, { status: 204, headers: { ...noStore, 'Set-Cookie': cookieLine(SESSION, '', 0) } });
      }
      if (!(await user(session))) return error(401, 'sign_in_required');
      if (!validId) return error(404, 'listing_not_found');
      let result;
      if (action === 'listing') result = await service.get(session, id);
      if (action === 'claim') result = await service.claim(session, id);
      if (action === 'inbox') result = await service.inbox(session,id);
      if (action === 'review-queue') result = await service.getForReview(session, id);
      if (['review','submit','ask','resolve-request','withdraw','recover'].includes(action)) {
        let body;
        try { body = await boundedJson(request); } catch { return error(400, 'invalid_json'); }
        if (action === 'submit') {
          if(!body || Object.keys(body).length!==2 || !Object.hasOwn(body,'profile') || !Object.hasOwn(body,'expected'))return error(400,'invalid_request');
          result = await service.submit(session,id,body.profile,body.expected);
        } else if (action === 'withdraw') {
          if(!body || Object.keys(body).length!==1 || !Object.hasOwn(body,'expected'))return error(400,'invalid_request');
          result = await service.withdraw(session,id,body.expected);
        } else if (action === 'recover') result = await service.recover(session,id,body);
        else if (action === 'ask') result = await service.ask(session,id,body);
        else if (action === 'resolve-request') result = await service.resolveRequest(session,id,body);
        else result = await service.review(session, id, body?.version, body?.decision);
      }
      return Response.json(result, { headers: noStore });
    } catch (caught) {
      const code = caught?.code;
      return Object.hasOwn(knownErrors, code) ? error(knownErrors[code], code) : error(503, 'maker_unavailable');
    }
  };
}
