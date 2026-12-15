import { createMakerAlerts } from '../scripts/directory/maker-alerts-v2.mjs';
import { makerCatalog } from '../scripts/directory/maker-catalog.mjs';
import { createMakerRuntime } from '../scripts/directory/maker-runtime-v2.mjs';
import { createMakerOwnerService } from '../scripts/directory/maker-owner-v2.mjs';
import { makerSettings } from '../scripts/directory/maker-settings-v2.mjs';
import { createMakerStore } from '../scripts/directory/maker-store-v2.mjs';

export function buildMakerHandler(env, fetcher = fetch) {
  const settings = makerSettings(env);
  const enabled = Boolean(settings);
  const notify = settings ? createMakerAlerts(env, fetcher) : null;
  const store = settings ? createMakerStore({ endpoint: env.MAKER_V2_DB_URL, key: env.MAKER_V2_DB_SECRET_KEY, fetch: fetcher }) : null;
  return createMakerRuntime({
    enabled, site: env.SUEDE_SITE, origin: settings?.origin,
    clientId: env.MAKER_V2_GITHUB_CLIENT_ID, clientSecret: env.MAKER_V2_GITHUB_CLIENT_SECRET,
    store, fetch: fetcher, makeService: github => createMakerOwnerService({
      enabled, site: env.SUEDE_SITE, projects: makerCatalog, github, store,
      isModerator: id => settings.moderators.has(id), hasReviewedClaim: record => store.hasReviewedClaim(record),
      notify,
    }),
  });
}

const handler = buildMakerHandler(process.env);
export default { fetch: handler };
