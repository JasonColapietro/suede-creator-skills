// Emails the Suede inbox when a maker claims a listing or sends a profile for review.
// Off unless RESEND_API_KEY is set. Sending is bounded so a slow mail API cannot hold a request.
const RESEND = 'https://api.resend.com/emails';
const DEFAULT_TO = 'jason@suedeai.ai';
const DEFAULT_FROM = 'Suede Directory <intake@suedeai.ai>';
const SITE = 'https://suedeai.directory';

function message(event) {
  const listing = `${SITE}/maker/?id=${encodeURIComponent(event.listingId)}`;
  const lines = [
    `Listing: ${event.name} (${event.listingId})`,
    `Repository: https://github.com/${event.repo}`,
    `GitHub account: https://api.github.com/user/${event.user}`,
  ];
  if (event.type === 'claimed') {
    return { subject: `${event.name} was claimed on Suede Directory`,
      text: ['A maker signed in with GitHub and claimed a listing.', '', ...lines, '', `Open the listing: ${listing}`].join('\n') };
  }
  if (event.type === 'profile_submitted') {
    return { subject: `${event.name} sent a profile for review on Suede Directory`,
      text: [`A maker sent revision ${event.version} of their profile. It stays private until a moderator approves it.`, '',
        ...lines, '', `Review it: ${listing}`].join('\n') };
  }
  return null;
}

export function createMakerAlerts(env = {}, fetcher = fetch) {
  const key = env.RESEND_API_KEY;
  if (typeof key !== 'string' || !key) return null;
  const to = env.MAKER_V2_ALERT_TO || DEFAULT_TO;
  const from = env.MAKER_V2_ALERT_FROM || DEFAULT_FROM;
  return async event => {
    const mail = message(event);
    if (!mail) return;
    const response = await fetcher(RESEND, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: mail.subject, text: mail.text }),
      redirect: 'error', signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error('Resend rejected the alert with status ' + response.status);
  };
}
