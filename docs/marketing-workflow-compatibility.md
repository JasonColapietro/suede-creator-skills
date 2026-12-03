# Suede marketing workflow compatibility

The canonical Suede contract and worked examples take precedence over upstream examples. Comparison of marketing snapshots `21c2750c238b62efe3746f637d53bfb3b655b7c5` → `68882ca594fc09dccb6385118df4b06ded66a26e` covers 53 upstream topics. “Compared” means reviewed or mapped, not copied line by line. Suede names, runtime permissions and existing validations remain authoritative. No external binaries, live account actions, paid integrations, fixture campaigns or vendor registries were installed. Where the upstream change only rewrites triggers, uses an unverified default, or replaces an existing Suede equivalent, keep the Suede workflow instead. The source license is preserved in NOTICE.md.

| Source topic | Suede destination | Changed files |
|---|---|---:|
| ab-testing | [workflow](../skills/suede-ab-testing/references/worked-contract.md) | 2 |
| ad-creative | [workflow](../skills/suede-ad-creative/references/worked-contract.md) | 8 |
| ads | [workflow](../skills/suede-ads/references/worked-contract.md) | 12 |
| ai-seo | [workflow](../skills/suede-ai-seo/references/worked-contract.md) | 11 |
| analytics | [workflow](../skills/suede-analytics/references/worked-contract.md) | 3 |
| aso | [workflow](../skills/suede-aso/references/worked-contract.md) | 3 |
| attribution | [workflow](../skills/suede-attribution/references/worked-contract.md) | 3 |
| churn-prevention | [workflow](../skills/suede-churn-prevention/references/worked-contract.md) | 2 |
| co-marketing | [workflow](../skills/suede-co-marketing/references/worked-contract.md) | 2 |
| cold-email | [workflow](../skills/suede-cold-email/references/usage-contract.md) | 5 |
| community-marketing | [workflow](../skills/suede-community-marketing/references/usage-contract.md) | 2 |
| competitor-profiling | [workflow](../skills/suede-competitor-profiling/references/usage-contract.md) | 1 |
| competitors | [workflow](../skills/suede-competitors/references/usage-contract.md) | 1 |
| content-strategy | [workflow](../skills/suede-content-strategy/references/usage-contract.md) | 1 |
| conversion-tracking | [workflow](../skills/suede-analytics/references/worked-contract.md) | 75 |
| copy-editing | [workflow](../skills/suede-copy/references/usage-contract.md) | 3 |
| copywriting | [workflow](../skills/suede-copy/references/usage-contract.md) | 4 |
| cro | [existing workflow](../skills/suede-site-alchemy/SKILL.md) | 1 |
| customer-research | [workflow](../skills/suede-customer-research/references/usage-contract.md) | 2 |
| directory-submissions | [workflow](../skills/suede-directory-submissions/references/usage-contract.md) | 7 |
| emails | [workflow](../skills/suede-emails/references/usage-contract.md) | 2 |
| events | No direct first-party counterpart | 1 |
| free-tools | [workflow](../skills/suede-free-tools/references/usage-contract.md) | 3 |
| image | [workflow](../skills/suede-image/references/usage-contract.md) | 2 |
| influencer-marketing | [workflow](../skills/suede-influencer-outreach/references/usage-contract.md) | 5 |
| launch | [workflow](../skills/suede-launch-packaging/references/worked-contract.md) | 1 |
| lead-magnets | [workflow](../skills/suede-lead-magnets/references/worked-contract.md) | 3 |
| link-building | [workflow](../skills/suede-link-outreach/references/prospect-worksheet.md) | 5 |
| marketing-council | [workflow](../skills/suede-marketing-council/references/worked-contract.md) | 1 |
| marketing-ideas | [workflow](../skills/suede-marketing-plan/references/worked-contract.md) | 1 |
| marketing-loops | [workflow](../skills/suede-marketing-loops/references/worked-contract.md) | 6 |
| marketing-plan | [workflow](../skills/suede-marketing-plan/references/worked-contract.md) | 5 |
| marketing-psychology | [workflow](../skills/suede-product-marketing/references/worked-contract.md) | 1 |
| offers | [workflow](../skills/suede-offers/references/worked-contract.md) | 3 |
| onboarding | [workflow](../skills/suede-onboarding/references/worked-contract.md) | 3 |
| paywalls | [workflow](../skills/suede-paywalls/references/worked-contract.md) | 4 |
| popups | [existing workflow](../skills/suede-site-alchemy/SKILL.md) | 1 |
| pricing | [workflow](../skills/suede-pricing/references/worked-contract.md) | 2 |
| product-marketing | [workflow](../skills/suede-product-marketing/references/worked-contract.md) | 2 |
| programmatic-seo | [workflow](../skills/suede-programmatic-seo/references/worked-contract.md) | 2 |
| prospecting | [workflow](../skills/suede-prospecting/references/worked-handoff.md) | 5 |
| public-relations | [workflow](../skills/suede-public-relations/references/worked-handoff.md) | 3 |
| referrals | [workflow](../skills/suede-referrals/references/worked-handoff.md) | 2 |
| reverse-engineer-marketing | [workflow](../skills/suede-reverse-engineer-anyone/references/usage-contract.md) | 45 |
| revops | [workflow](../skills/suede-revops/references/worked-handoff.md) | 4 |
| sales-enablement | [workflow](../skills/suede-sales-enablement/references/worked-handoff.md) | 1 |
| schema | [workflow](../skills/suede-seo-audit/references/worked-handoff.md) | 2 |
| seo-audit | [workflow](../skills/suede-seo-audit/references/worked-handoff.md) | 3 |
| signup | [workflow](../skills/suede-onboarding/references/worked-contract.md) | 1 |
| site-architecture | [workflow](../skills/suede-seo-audit/references/worked-handoff.md) | 1 |
| sms | [workflow](../skills/suede-sms/references/worked-handoff.md) | 1 |
| social | [workflow](../skills/suede-social/references/worked-handoff.md) | 7 |
| video | [workflow](../skills/suede-video/references/worked-handoff.md) | 4 |

[File-level dispositions](marketing-workflow-delta.json). Open GEO is a vendored distribution: sync from the accepted canonical commit and validate its source lock separately. A source PR does not update installed copies or registry packages.
