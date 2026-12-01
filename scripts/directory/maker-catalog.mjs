import { createHash } from 'node:crypto';
import featured from '../../directory/featured-projects.json' with { type: 'json' };
import inclusions from '../../directory/inclusions.json' with { type: 'json' };
import index from '../../docs/directory/search-index.json' with { type: 'json' };

// The published search index knows whether a skill has its own page or a row
// on a repository page. Both must resolve to the same server-owned claim target.
// Claim links and saved claims use the original directory ID even after a repo rename.
const claimKey = entry => inclusions.original_claim_paths?.[entry.id] || entry.id;
export const skillTargets = index.map(entry => ({
  id: 'skill-' + createHash('sha256').update(claimKey(entry)).digest('hex'),
  kind: 'skill',
  name: entry.name,
  repo: entry.repo,
  href: entry.href,
  listingPath: entry.id,
}));
// Every featured project and directory member with a GitHub repository can be
// claimed, including listings still in review, because ownership is proven on the
// repository itself. A listing on hold sets "claims": false.
export const featuredClaimTargets = [...featured.projects, ...(featured.members || [])]
  .filter(item => item.claims !== false && Boolean(item.canonical_repo || item.repo));
export const makerCatalog = [...featuredClaimTargets, ...skillTargets];
