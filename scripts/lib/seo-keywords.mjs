// Central page -> <meta name="keywords"> map for skills.suedeai.ai.
//
// Keys are paths relative to docs/. Every indexable page (has a canonical
// link, no noindex) must have an entry here, and every entry must point at an
// indexable page. tests/test_meta_keywords.mjs enforces both directions.
//
// Hand-authored pages get the tag written by scripts/apply-seo-keywords.mjs.
// docs/book/ is generated, so scripts/build-book-site.mjs reads this map and
// renders the tag (and the JSON-LD `keywords`) itself.
//
// Rules: real search terms that match what the page actually covers, 3-10
// per page, the page's primary term first (it must appear in the <title>, and
// on skill pages in the <h1>), lowercase except proper nouns and brands, and at
// most one brand term. One owner page per head term: "claude code skills"
// (12,100/mo) belongs to index.html and "claude code skills guide" to
// guide.html; no other page carries either. "generative engine optimization"
// belongs to seo.suedeai.ai, so no page here carries it.
// Measured volumes come from ~/seo keywords-report.json (2026-09-08):
// claude code skills 12,100/mo, agent skills marketplace 480, generative
// engine optimization 4,400, ai visibility audit 110.

import DIRECTORY_KEYWORDS from "./directory-keywords.json" with { type: "json" };

export const SEO_KEYWORDS = {
  "ai-instructions/index.html": ["AI instructions", "official sources", "citation guidance"],
  // ---------------------------------------------------------------- core
  "index.html": [
    "claude code skills",
    "ai seo skills",
    "geo skills",
    "seo audit skills",
    "ai visibility audit",
    "answer engine optimization",
    "codex skills",
    "agent skills marketplace",
    "open source agent skills",
    "Suede Skills",
  ],
  "open-geo/index.html": ["SEO GEO and AEO skills", "technical SEO audit", "source HTML audit", "Open GEO"],
  "guide.html": [
    "claude code skills guide",
    "claude code skills tutorial",
    "agent orchestration",
    "which agent skill to use",
    "Suede Skills",
  ],
  "plugins.html": [
    "install claude code skills",
    "claude code plugin marketplace",
    "claude code plugin",
    "Suede Skills",
  ],
  "marketing.html": [
    "claude marketing skills",
    "claude skills for marketing",
    "claude code marketing skills",
    "marketing skills for claude",
    "Suede Skills",
  ],
  "copy.html": [
    "launch copy bank",
    "CTA copy",
    "SEO copy",
    "Suede Skills",
  ],
  "bench/index.html": [
    "seo skill bench",
    "seo agent skills",
    "seo skills leaderboard",
    "best seo skills for claude code",
    "Suede Skills",
  ],
  "listings.html": [
    "claude code skills registry",
    "skills.sh listing",
    "mcp registry listing",
    "awesome claude skills",
    "Suede Skills",
  ],
  "cracked.html": [
    "agentic coding stack",
    "multi-agent orchestration",
    "adversarial code review",
    "Suede Skills",
  ],
  "skills/index.html": [
    "agent skills catalog",
    "SEO audit skill",
    "conversion copy skill",
    "business operations skills",
    "app delivery skills",
    "Suede Skills",
  ],

  // ---------------------------------------------------------------- blog
  "blog/index.html": [
    "claude code skills blog",
    "skill pack updates",
    "Suede Skills",
  ],
  "blog/android-recommend-next-action-and-workflows.html": [
    "android app factory skill",
    "android app workflow with ai agents",
    "recommend next action skill",
    "Suede Skills",
  ],
  "blog/memory-belongs-in-skills.html": [
    "claude code memory file",
    "CLAUDE.md token cost",
    "agent memory vs skills",
    "progressive disclosure",
    "Suede Skills",
  ],
  "blog/not-for-the-line-that-makes-a-pack-work.html": [
    "NOT FOR boundary",
    "agent skill descriptions",
    "skill routing",
    "Suede Skills",
  ],
  "blog/progressive-disclosure-ship-dag-and-mcp.html": [
    "progressive disclosure agent skills",
    "CI ship gate",
    "ship DAG",
    "mcp server for agent skills",
    "Suede Skills",
  ],
  "blog/seven-agent-workflows.html": [
    "agent workflow examples",
    "AI skills directory",
    "MCP workflows",
    "Suede Skills",
  ],
  "blog/two-skills-and-the-bugs-that-wrote-them.html": [
    "google play publishing from terminal",
    "cross-surface parity contract",
    "fastlane google play",
    "Suede Skills",
  ],
  "blog/vetted-is-a-procedure-not-a-compliment.html": [
    "agent skill supply chain",
    "vetting third-party components",
    "license review",
    "dependency pinning",
    "Suede Skills",
  ],
  "blog/why-breadth-is-free.html": [
    "agent skill scope",
    "large skill packs",
    "automating tasks with ai agents",
    "Suede Skills",
  ],

  // ---------------------------------------------------------------- book
  "book/index.html": [
    "agent skills book",
    "free book on claude code skills",
    "how agent skills work",
    "writing SKILL.md",
    "S-Tier builder's book",
  ],
  "book/front-matter.html": [
    "how to use agent skills",
    "agent skills for beginners",
    "s-tier book introduction",
    "S-Tier builder's book",
  ],
  "book/the-competence-gap.html": [
    "ai agent procedure",
    "prompting vs procedure",
    "S-Tier builder's book",
  ],
  "book/anatomy-of-a-skill.html": [
    "SKILL.md anatomy",
    "skill frontmatter",
    "skill description field",
    "S-Tier builder's book",
  ],
  "book/the-description-contract.html": [
    "skill description routing",
    "trigger words",
    "NOT FOR boundaries",
    "S-Tier builder's book",
  ],
  "book/full-send.html": [
    "outcome-bound agent work",
    "agent mission planning",
    "parallel agent lanes",
    "S-Tier builder's book",
  ],
  "book/lanes-fleets-and-collisions.html": [
    "git worktree isolation",
    "agent file ownership",
    "parallel agents",
    "S-Tier builder's book",
  ],
  "book/evidence-or-it-did-not-ship.html": [
    "verification before completion",
    "ai agent verification",
    "release evidence",
    "S-Tier builder's book",
  ],
  "book/grading-your-own-work.html": [
    "code grading rubric",
    "A-F ship grade",
    "code review lanes",
    "S-Tier builder's book",
  ],
  "book/design-and-copy-are-engineering.html": [
    "design tokens",
    "anti-slop writing",
    "design system engineering",
    "copywriting with ai",
    "S-Tier builder's book",
  ],
  "book/getting-found.html": [
    "getting cited by ai search",
    "ai search visibility",
    "SEO audit lanes",
    "S-Tier builder's book",
  ],
  "book/shipping-into-the-real-world.html": [
    "app store release",
    "release evidence gates",
    "S-Tier builder's book",
  ],
  "book/the-s-tier-ladder.html": [
    "ai coding skill levels",
    "agent builder progression",
    "S-Tier builder's book",
  ],
  "book/taste-judgment-and-stopping.html": [
    "engineering judgment",
    "scope creep",
    "knowing when to stop",
    "S-Tier builder's book",
  ],
  "book/write-your-own.html": [
    "how to write a claude code skill",
    "authoring agent skills",
    "SKILL.md references",
    "skill linting",
    "S-Tier builder's book",
  ],
  "book/the-first-ninety-days.html": [
    "agent skills practice plan",
    "learning claude code",
    "S-Tier builder's book",
  ],
  "book/skill-index.html": [
    "claude code skills list",
    "agent skills index",
    "S-Tier builder's book",
  ],
  "book/the-rules.html": [
    "agent engineering rules",
    "ai coding best practices",
    "S-Tier builder's book",
  ],

  // --------------------------------------------------------------- skills
  "skills/android-app-factory.html": [
    "android app factory",
    "android app builder",
    "kotlin jetpack compose",
    "google play billing",
    "google play data safety form",
    "android app development with ai",
    "Suede Skills",
  ],
  "skills/suede-ab-testing.html": [
    "a/b testing",
    "a/b test sample size",
    "experiment design",
    "test duration",
    "Suede Skills",
  ],
  "skills/suede-ad-creative.html": [
    "ad creative",
    "ad headlines",
    "ad hooks",
    "creative testing",
    "Suede Skills",
  ],
  "skills/suede-ads.html": [
    "ads",
    "paid ads management",
    "ad campaign structure",
    "negative keywords",
    "ad budget pacing",
    "break-even roas",
    "Suede Skills",
  ],
  "skills/suede-ai-eval.html": [
    "eval",
    "ai evals",
    "llm evaluation",
    "failure rubrics",
    "RAG testing",
    "eval gates",
    "Suede Skills",
  ],
  "skills/suede-ai-seo.html": [
    "answer engine optimization",
    "ai seo",
    "llms.txt",
    "ai overviews optimization",
    "get cited by chatgpt",
    "Suede Skills",
  ],
  "skills/suede-analytics.html": [
    "analytics",
    "analytics tracking plan",
    "event tracking",
    "conversion tracking",
    "UTM parameters",
    "tag audit",
    "Suede Skills",
  ],
  "skills/suede-app-rea.html": [
    "app rea skills",
    "mobile app reverse engineering",
    "Android APK analysis",
    "iOS IPA analysis",
    "DEX decompilation",
    "Mach-O static analysis",
    "Suede Skills",
  ],
  "skills/suede-aso.html": [
    "app store optimization",
    "ASO audit",
    "app store keywords",
    "google play listing",
    "Suede Skills",
  ],
  "skills/suede-attribution.html": [
    "attribution",
    "marketing attribution",
    "attribution models",
    "self-reported attribution",
    "conversion attribution",
    "Suede Skills",
  ],
  "skills/suede-campaign-in-a-box.html": [
    "campaign in a box",
    "music release campaign",
    "artist rollout plan",
    "release rollout calendar",
    "fan engagement",
    "Suede Skills",
  ],
  "skills/suede-ci-gate.html": [
    "ci gate",
    "ci merge gate",
    "github actions required checks",
    "branch protection",
    "path-filtered ci",
    "Suede Skills",
  ],
  "skills/suede-clip-to-guide.html": [
    "clip to guide",
    "video clip content",
    "fair use guidance",
    "Suede Skills",
  ],
  "skills/suede-co-marketing.html": [
    "co-marketing",
    "partner marketing",
    "joint offer",
    "audience overlap",
    "Suede Skills",
  ],
  "skills/suede-code.html": [
    "code review",
    "claude code review skill",
    "code review and ship grade",
    "ai code review",
    "A-F code grade",
    "findings-only review",
    "OWASP review",
    "deploy readiness",
    "Next.js review",
    "TypeScript review",
  ],
  "skills/suede-cold-email.html": [
    "cold email",
    "b2b cold email",
    "cold email personalization",
    "cold email subject lines",
    "follow-up sequence",
    "Suede Skills",
  ],
  "skills/suede-community-marketing.html": [
    "community marketing",
    "community building",
    "discord community",
    "community moderation",
    "Suede Skills",
  ],
  "skills/suede-competitor-profiling.html": [
    "competitor profiling",
    "competitive analysis",
    "competitor research",
    "Suede Skills",
  ],
  "skills/suede-reverse-engineer-anyone.html": [
    "reverse engineer anyone",
    "reverse engineer marketing",
    "growth teardown",
    "how did they grow",
    "Suede Skills",
  ],
  "skills/suede-competitors.html": [
    "competitor comparison",
    "competitor comparison page",
    "alternative pages",
    "versus pages",
    "competitor pages seo",
    "Suede Skills",
  ],
  "skills/suede-content-strategy.html": [
    "content strategy",
    "content pillars",
    "content audit",
    "topic prioritization",
    "Suede Skills",
  ],
  "skills/suede-component-lab.html": [
    "component lab",
    "component workbench",
    "synthetic UI states",
    "component stress fixtures",
    "live component variants",
    "Suede Skills",
  ],
  "skills/suede-interface-explain.html": [
    "interface explain",
    "interface mechanism explanation",
    "source-backed UI explanation",
    "UI state transitions",
    "read-only interface analysis",
    "Suede Skills",
  ],
  "skills/suede-pack-ship.html": [
    "pack ship",
    "skill registration",
    "directory inventory",
    "changelog",
    "production preview",
    "Suede Skills",
  ],
  "skills/suede-upskill.html": [
    "upskill skills",
    "repeated corrections",
    "agent skills",
    "CI failures",
    "automation opportunities",
    "project history",
    "Suede Skills",
  ],
  "skills/suede-design-guides.html": [
    "design guides",
    "spacing scale",
    "layout grid",
    "responsive breakpoints",
    "Material 3 spacing",
    "Carbon grid",
    "Suede Skills",
  ],
  "skills/suede-animation-tools.html": [
    "animation tools",
    "UI animation library",
    "Motion vs Anime.js",
    "Lottie player",
    "reduced motion",
    "CSS animation",
    "Suede Skills",
  ],
  "skills/suede-unslop-ui.html": [
    "unslop UI",
    "AI-generated UI",
    "vibe-coded interface cleanup",
    "UI declutter",
    "dashboard cleanup",
    "interface design rules",
    "Suede Skills",
  ],
  "skills/suede-copy.html": [
    "copy",
    "conversion copy",
    "copywriting skill",
    "landing page copy",
    "SEO copywriting",
    "answer engine optimization copy",
    "brand voice",
    "email copy",
    "CTA writing",
    "anti-slop review",
  ],
  "skills/suede-customer-research.html": [
    "customer research",
    "customer interview synthesis",
    "voice of customer",
    "support ticket analysis",
    "Suede Skills",
  ],
  "skills/suede-design.html": [
    "design",
    "design system",
    "website redesign",
    "landing page design",
    "design system tokens",
    "component polish",
    "OKLCH color",
    "fluid typography",
    "dark mode tokens",
    "visual QA",
  ],
  "skills/suede-deslop.html": [
    "ai humanizer",
    "claude humanizer skill",
    "deslop skill",
    "ai writing cleanup",
    "remove ai writing patterns",
    "ai prose cleanup",
    "anti-slop",
    "copy editing",
    "prose quality",
    "Suede Skills",
  ],
  "skills/suede-directory-submissions.html": [
    "directory submissions",
    "product directory listing",
    "launch directories",
    "startup directories",
    "Suede Skills",
  ],
  "skills/suede-emails.html": [
    "lifecycle email",
    "email sequences",
    "onboarding emails",
    "welcome email",
    "win-back emails",
    "Suede Skills",
  ],
  "skills/suede-free-tools.html": [
    "free tools",
    "free tool marketing",
    "engineering as marketing",
    "calculator lead generation",
    "build vs buy",
    "Suede Skills",
  ],
  "skills/suede-graph-flo-xr.html": [
    "graph flo xr",
    "multi-agent plan search",
    "competing implementation plans",
    "adversarial verification",
    "Suede Skills",
  ],
  "skills/suede-image.html": [
    "image",
    "marketing image",
    "ai image prompts",
    "open graph images",
    "social preview images",
    "image compression",
    "Suede Skills",
  ],
  "skills/suede-influencer-outreach.html": [
    "influencer outreach",
    "creator outreach",
    "influencer pitch",
    "creator partnerships",
    "collab proposal",
    "Suede Skills",
  ],
  "skills/suede-lead-magnets.html": [
    "lead magnet",
    "lead magnets",
    "gated content",
    "content upgrade",
    "lead generation",
    "Suede Skills",
  ],
  "skills/suede-marketing-council.html": [
    "marketing council",
    "marketing strategy council",
    "marketing strategy frameworks",
    "marketing advisory",
    "marketing decision making",
    "Suede Skills",
  ],
  "skills/suede-marketing-loops.html": [
    "marketing loop",
    "marketing automation loops",
    "ad fatigue",
    "ranking drop alerts",
    "marketing operations",
    "Suede Skills",
  ],
  "skills/suede-gtm-roadmap.html": [
    "GTM roadmap",
    "go to market roadmap",
    "go to market strategy",
    "marketing channel order",
    "which marketing channel first",
    "small business marketing",
    "Suede Skills",
  ],
  "skills/suede-camera-tricks.html": [
    "camera tricks",
    "AI camera prompts",
    "AI video camera angles",
    "camera angle prompts",
    "shot list prompts",
    "cinematic AI video prompts",
    "storyboard camera",
    "Suede Skills",
  ],
  "skills/suede-storytelling.html": [
    "storytelling",
    "business storytelling",
    "founder story",
    "case study writing",
    "storytelling skill",
    "story post",
    "brand story writing",
    "Suede Skills",
  ],
  "skills/suede-viral-formats.html": [
    "viral formats",
    "viral post formats",
    "social media post formats",
    "shareable post ideas",
    "post format ideas",
    "carousel ideas",
    "Suede Skills",
  ],
  "skills/suede-content-factory.html": [
    "content factory",
    "short video workflow",
    "Reels TikTok Shorts pipeline",
    "video content system",
    "short form video ideas",
    "content batching",
    "Suede Skills",
  ],
  "skills/suede-ugc.html": [
    "UGC",
    "social media guide template",
    "carousel template",
    "swipe pages",
    "Instagram carousel design",
    "how-to carousel",
    "infographic pages",
    "Suede Skills",
  ],
  "skills/suede-marketing-plan.html": [
    "marketing planning",
    "marketing plan",
    "90 day marketing plan",
    "marketing ideas",
    "marketing tactics",
    "AARRR funnel",
    "growth marketing plan",
    "Suede Skills",
  ],
  "skills/suede-newsroom.html": [
    "newsroom",
    "ai content pipeline",
    "content team workflow",
    "content distribution",
    "multi-agent content",
    "Suede Skills",
  ],
  "skills/suede-offers.html": [
    "offer design",
    "irresistible offer",
    "marketing psychology",
    "bonus stack",
    "risk reversal guarantee",
    "social proof",
    "loss aversion",
    "Suede Skills",
  ],
  "skills/suede-onboarding.html": [
    "onboarding",
    "user onboarding",
    "signup flow optimization",
    "activation metric",
    "onboarding flow",
    "signup form",
    "empty states",
    "Suede Skills",
  ],
  "skills/suede-ops-architecture.html": [
    "operations architecture",
    "business process automation",
    "ai agents for operations",
    "tool consolidation",
    "Suede Skills",
  ],
  "skills/suede-ops-assessment.html": [
    "operations assessment",
    "business process audit",
    "bottleneck analysis",
    "data silos",
    "Suede Skills",
  ],
  "skills/suede-parity-contract.html": [
    "parity contract",
    "cross-surface parity",
    "shared constants across platforms",
    "web ios android parity",
    "generated contract",
    "Suede Skills",
  ],
  "skills/suede-paywalls.html": [
    "paywall",
    "paywall design",
    "upgrade prompts",
    "feature gates",
    "trial expiry",
    "Suede Skills",
  ],
  "skills/suede-play-release.html": [
    "google play release",
    "google play publishing api",
    "play console testing track",
    "android release automation",
    "Suede Skills",
  ],
  "skills/suede-pricing.html": [
    "pricing",
    "saas pricing",
    "pricing strategy",
    "value metric",
    "freemium vs free trial",
    "packaging and pricing",
    "Suede Skills",
  ],
  "skills/suede-product-marketing.html": [
    "product marketing",
    "positioning",
    "ideal customer profile",
    "product marketing context",
    "Suede Skills",
  ],
  "skills/suede-programmatic-seo.html": [
    "programmatic seo",
    "programmatic seo templates",
    "thin content",
    "internal linking at scale",
    "noindex thin pages",
    "Suede Skills",
  ],
  "skills/suede-prospecting.html": [
    "prospecting",
    "sales prospecting",
    "lead enrichment",
    "account scoring",
    "Suede Skills",
  ],
  "skills/suede-public-relations.html": [
    "public relations",
    "press pitch",
    "media list",
    "newsjacking",
    "Suede Skills",
  ],
  "skills/suede-referrals.html": [
    "referral",
    "referral program",
    "refer a friend",
    "affiliate program",
    "referral fraud controls",
    "Suede Skills",
  ],
  "skills/suede-release-linter.html": [
    "release linter",
    "music metadata linter",
    "release readiness",
    "music release metadata",
    "sample clearance status",
    "Suede Skills",
  ],
  "skills/suede-revops.html": [
    "revenue operations",
    "revops",
    "lead scoring",
    "lead routing",
    "CRM hygiene",
    "Suede Skills",
  ],
  "skills/suede-rights-passport.html": [
    "rights passport",
    "music rights package",
    "music rights audit",
    "creator provenance",
    "royalty splits",
    "licensing readiness",
    "provenance mapping",
    "Suede Skills",
  ],
  "skills/suede-sales-enablement.html": [
    "sales enablement",
    "pitch deck",
    "objection handling",
    "demo script",
    "one-pager",
    "Suede Skills",
  ],
  "skills/suede-seo-audit.html": [
    "seo audit",
    "ai visibility audit",
    "AEO audit",
    "schema validation",
    "E-E-A-T",
    "metadata audit",
    "Suede Skills",
  ],
  "skills/suede-ship-copy.html": [
    "ship copy",
    "multi-agent copywriting",
    "copy research workflow",
    "agent DAG",
    "Suede Skills",
  ],
  "skills/suede-site-alchemy.html": [
    "site alchemy",
    "conversion rate optimization",
    "funnel analysis",
    "friction audit",
    "landing page QA",
    "mobile CRO",
    "Suede Skills",
  ],
  "skills/suede-sms.html": [
    "sms",
    "sms marketing",
    "TCPA consent",
    "A2P 10DLC registration",
    "sms vs email",
    "Suede Skills",
  ],
  "skills/suede-social.html": [
    "social",
    "social media strategy",
    "instagram growth",
    "instagram audit",
    "instagram reels strategy",
    "content repurposing",
    "social media content",
    "viral post analysis",
    "Suede Skills",
  ],
  "skills/suede-sync-packaging.html": [
    "sync packaging",
    "sync licensing",
    "sync one-sheet",
    "music supervisor pitch",
    "sync pitching",
    "Suede Skills",
  ],
  "skills/suede-v2-simplifier.html": [
    "V2 Simplifier",
    "refactoring",
    "regression testing",
    "duplicate code",
    "AI app security check",
    "AI coding workflow",
    "Suede Skills",
  ],
  "skills/suede-video.html": [
    "video",
    "marketing video",
    "video scripting",
    "video storyboard",
    "video hooks",
    "video repurposing",
    "Suede Skills",
  ],
  "skills/suede-visibility-grader.html": [
    "visibility grader",
    "website visibility grader",
    "CTA grading",
    "AI readability",
    "Suede Skills",
  ],
  "skills/suede-workflow-skills.html": [
    "workflow",
    "workflow skills router",
    "skill router",
    "workflow skills",
    "next action recommendation",
    "ai agent next step",
    "Suede Skills",
  ],
};

Object.assign(SEO_KEYWORDS, { "skills/suede-domain-migration.html": ["domain migration skills", "domain migration checklist", "redirect mapping", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-internal-linking.html": ["internal linking skills", "orphan page audit", "crawl graph", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-link-outreach.html": ["link outreach skills", "editorial link building", "backlink outreach review", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-media-transcript.html": ["media transcript skills", "timecoded transcription", "caption QA", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-organic-gap-research.html": ["organic gap research skills", "competitor gap analysis", "backlink research", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-reddit-serp.html": ["reddit serp skills", "Reddit search research", "community intent research", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-release-to-marketing.html": ["release to marketing skills", "release evidence", "software launch copy", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-search-titles.html": ["search titles skills", "title tag optimization", "search click-through rate", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-seo-proof-kb.html": ["seo proof library skills", "SEO evidence library", "first-hand proof", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-seo-sprint.html": ["seo sprint skills", "single page SEO plan", "SEO sprint checklist", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-serp-research.html": ["serp research skills", "SERP overlap analysis", "search intent clustering", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-syndication.html": ["syndication skills", "content syndication plan", "canonical URLs", "Suede Skills"] });

// docs/directory/ is generated by scripts/build-directory.mjs, which writes
// one entry per page to directory-keywords.json from the directory dataset.
Object.assign(SEO_KEYWORDS, DIRECTORY_KEYWORDS);

export function keywordsFor(page) {
  return SEO_KEYWORDS[page] || null;
}

export function keywordsContent(page) {
  const list = keywordsFor(page);
  return list ? list.join(", ") : null;
}

Object.assign(SEO_KEYWORDS, { "skills/suede-patient-reviews.html": ["patient reviews skills", "healthcare content strategy", "patient review analysis", "medical practice SEO", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-rea-healthcare.html": ["rea healthcare skills", "healthcare SEO", "reverse engineer healthcare SEO", "medical SEO", "clinical content review", "AI search healthcare", "Suede Skills"] });

Object.assign(SEO_KEYWORDS, { "skills/suede-rea-practice.html": ["rea practice skills", "local practice SEO", "dental SEO", "medical practice marketing", "healthcare local SEO", "online booking", "Suede Skills"] });
Object.assign(SEO_KEYWORDS, { "skills/open-web-foundation.html": ["open web foundation", "vibe coding SEO", "vibe coded website audit", "production ready website", "technical SEO", "website security headers", "Suede Skills"] });
