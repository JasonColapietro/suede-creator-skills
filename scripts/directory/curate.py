"""Turn parsed SKILL.md records into directory/skills.json.

    SUEDE_DIRECTORY_DATE=2026-10-16 python3 -I scripts/directory/curate.py \
        --raw skills-raw.json --labels directory/labels.json --out directory/skills.json

Listing rules (published on /directory/methodology/):
  * frontmatter plus at least six of the seven graded Suede Skill Check
    checks, and a declared license (the numeric score does not gate listing)
  * a description written mainly in English
  * not a template, example, draft or test fixture
  * one listing per skill: exact copies across repositories keep the copy in
    the most-cited repository, and a repository that ships the same skill
    name in several harness folders keeps one
  * nothing the site's public-copy guards reject

directory/labels.json holds the editorial layer: a category for every skill
and, for featured skills, a one-sentence summary in the directory's words.
A skill with no label falls back to keyword classification and is not
featured until it has a summary.
"""
import argparse
import collections
import datetime as dt
import hashlib
import importlib.util
import json
import os
import re
import sys
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from grade import CHECKS, SCORE_METHOD, all_checks_pass, grade, quality_score, run_checks, structural_pass  # noqa: E402
from citations import receipts  # noqa: E402

REPO_ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")


def privacy_guard():
    """The repository's public-privacy check (scripts/check-public-privacy.py)
    as a function of one listing's text. CI runs that check over every
    published file, so a listing whose author text carries a home-directory
    path, an email address or a phone number is dropped here rather than
    failing the build. Checked with a docs/ label, the strictest surface."""
    spec = importlib.util.spec_from_file_location("public_privacy", os.path.join(REPO_ROOT, "scripts", "check-public-privacy.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    policy = json.load(open(os.path.join(REPO_ROOT, "scripts", "public-privacy-policy.json")))
    return lambda text: [f["category"] for f in module.check_text(text, "docs/directory/index.html", policy)]

CATEGORIES = [
    ("documents-office", [r"\bdocx?\b", r"\bpdf", r"\bpptx?\b", r"\bxlsx?\b", r"spreadsheet", r"powerpoint", r"\bexcel\b", r"word document", r"\bslides?\b", r"presentation"]),
    ("frontend-design", [r"\bdesign", r"\bui\b", r"\bux\b", r"frontend", r"\bcss\b", r"tailwind", r"figma", r"component", r"animation", r"typograph", r"accessib"]),
    ("testing-qa", [r"\btests?\b", r"testing", r"playwright", r"\be2e\b", r"\bqa\b", r"\btdd\b", r"debug"]),
    ("code-review-quality", [r"code review", r"pull request", r"refactor", r"\blint", r"code quality", r"best practices"]),
    ("devops-cloud", [r"deploy", r"docker", r"kubernetes", r"terraform", r"\baws\b", r"\bgcp\b", r"azure", r"cloudflare", r"ci/cd", r"infrastructure", r"observab", r"incident"]),
    ("data-databases", [r"\bsql\b", r"database", r"analytics", r"bigquery", r"postgres", r"mongodb", r"redis", r"dashboard", r"warehouse"]),
    ("ai-agents-llm", [r"\bagents?\b", r"\bllms?\b", r"prompt", r"\bmcp\b", r"\brag\b", r"embedding", r"fine-?tun", r"\bevals?\b", r"inference"]),
    ("marketing-seo", [r"\bseo\b", r"marketing", r"\bads?\b", r"advertis", r"copywrit", r"growth", r"campaign", r"social media", r"conversion"]),
    ("writing-content", [r"writing", r"prose", r"humani[sz]", r"\bblog", r"editing", r"story", r"novel"]),
    ("product-management", [r"product manag", r"\bprd\b", r"roadmap", r"user stor", r"\bokrs?\b", r"prioriti"]),
    ("security", [r"securit", r"vulnerab", r"pentest", r"threat", r"fuzz", r"semgrep", r"codeql"]),
    ("media-creative", [r"video", r"\bimage", r"audio", r"music", r"\bgif", r"remotion", r"blender", r"photo", r"diagram"]),
    ("productivity-knowledge", [r"notion", r"obsidian", r"calendar", r"gmail", r"\bemail", r"google workspace", r"\bslack\b", r"jira", r"meeting"]),
    ("science-research", [r"scientif", r"biolog", r"chemi", r"physic", r"bioinformat", r"genom", r"protein", r"academic", r"clinical"]),
    ("business-finance", [r"financ", r"crypto", r"trading", r"\bsales\b", r"legal", r"contract", r"accounting", r"e-?commerce", r"payment", r"career"]),
    ("developer-tools", [r"\bgit\b", r"\bcli\b", r"\bapi\b", r"\bsdk\b", r"typescript", r"python", r"\brust\b", r"golang", r"swift", r"android", r"flutter", r"framework"]),
]
CAT_RES = [(slug, [re.compile(k, re.I) for k in kws]) for slug, kws in CATEGORIES]

# Content filters. ALWAYS_TERMS are phrases the site's public-copy guard
# (tests/test_neutral_oss_positioning.py) rejects anywhere under docs/, plus
# adult and malware terms. CONTEXT_TERMS count only outside a defensive
# context, so a skill that detects jailbreaks or filters NSFW content stays.
ALWAYS_TERMS = re.compile(
    r"telegram|join discord|follow on x|token airdrop|airdrop eligibility|passport stamp|stampable|points-ready|future rewards"
    r"|suede holder|suede-ready|suede intake|suede transfer|stamping api|passport signal|patented signing device|suede ambassador"
    r"|\bporn|onlyfans|keylogger|\bcrack(ed|ing)\b",
    re.I,
)
CONTEXT_TERMS = re.compile(r"jailbreak\w*|\bnsfw\b", re.I)
DEFENSIVE = re.compile(r"detect|guard|filter|block|classif|moderat|safety|safe\b|screen|prevent|defen|protect|red[- ]team|evaluat|scan", re.I)


def content_filtered(text):
    if ALWAYS_TERMS.search(text):
        return True
    for m in CONTEXT_TERMS.finditer(text):
        window = text[max(0, m.start() - 60) : m.end() + 60]
        if not DEFENSIVE.search(window):
            return True
    return False


# The published listing policy (/directory/methodology/). Each rule reads the
# name, the whole description and the repository name. The bare word "scrape"
# counts only when it opens the description or sits in the name, because a
# general browser or crawling tool that lists scraping among other uses stays
# listed. A vendor's skills for its own service are exempt from rules 2 and 3.
SOCIAL = r"(linkedin|instagram|facebook|tiktok|twitter|\bx\b|x\.com|reddit|threads|xiaohongshu|youtube|discord|whatsapp)"
POLICY = {
    "automates posting, messaging or account activity on a social platform": (False, False, re.compile(
        r"auto-?(comment|post|posting|dm|like|follow|engage)\w*"
        r"|\b(dms?|direct messages?)\b[^.]{0,30}\bautomat|automat\w*[^.]{0,40}\b(dms?|direct messages?|connection (requests|invites))\b"
        r"|keyword-based reply posting|\bwarm-?up\b[^.]{0,40}\baccounts?\b|\baccounts?\b[^.]{0,40}\bwarm-?up"
        r"|multiple [\w-]+ accounts|multi-account|round-robin[^.]{0,40}\baccounts|plant(s|ing)? brand content|astroturf"
        rf"|{SOCIAL}[^.]{{0,25}}\b(automation|bot)\b|\b(send|sending) (messages|dms|connection requests|invites)[^.]{{0,40}}{SOCIAL}"
        rf"|{SOCIAL}[^.]{{0,60}}\b(send|sending) (messages|dms|connection requests|invites)|\bmanage connections\b|\bexport followers\b",
        re.I,
    )),
    "works around a site's blocks, CAPTCHAs or official API": (True, False, re.compile(
        r"\b(403|blocked|blocks)\b[^.]{0,40}\b(unlock|work(ing)? around|get around|bypass)"
        r"|\b(unlock|work(ing)? around|get around)\b[^.]{0,40}\b(403|block)"
        r"|\bbypass\w*[^.]{0,30}\b(blocks?|blocking|captchas?|rate limits?|bot detection|ip bans?)"
        r"|unofficial[^.]{0,25}\b(client|api|wrapper)|captcha[^.]{0,20}(solv|bypass)|(solv|bypass)\w*[^.]{0,20}captcha|capsolver|2captcha"
        r"|avoid (detection|bans?)|undetect|evade (detection|bans?|limits)|supplement restricted web access"
        r"|returns? (a )?(403|blocked)\b|-hop unlock|not affiliated with x corp",
        re.I,
    )),
    "has scraping a third-party site as its main job": (True, False, re.compile(
        rf"\bapify\b[\s\S]{{0,200}}{SOCIAL}|{SOCIAL}[\s\S]{{0,200}}\bapify\b|scraper (service|api)"
        r"|\b(people|users|accounts) who (liked|commented|reacted|engaged)"
        rf"|scrap\w*[^.]{{0,40}}\b(engagers|commenters|likers|followers|profiles|{SOCIAL}|google maps|amazon)"
        rf"|\b(engagers|commenters|likers)\b[^.]{{0,40}}\b(scrap|extract|export|pull)",
        re.I,
    )),
    "collects people's personal data by scraping a social network or map listings": (False, False, re.compile(
        rf"{SOCIAL}[^.]{{0,40}}\b(profiles?|engagers|commenters|followers|attendees|speakers|members)\b[^.]{{0,40}}\b(scrap\w*|harvest\w*|extract\w*|export\w*)"
        rf"|\b(scrap\w*|harvest\w*|extract\w*|export\w*)\b[^.]{{0,40}}{SOCIAL}[^.]{{0,40}}\b(profiles?|engagers|commenters|followers|attendees|speakers|members|contact)"
        r"|google maps[^.]{0,40}\b(contact|emails?|phones?)\b|\b(contact|emails?|phones?)\b[^.]{0,60}\bgoogle maps"
        r"|\bpeople search\b[^.]{0,30}\bscrap",
        re.I,
    )),
}
# Strong signals inside SKILL.md or the skill's file names. Each maps to the
# rule it evidences; negated mentions ("never use 2captcha") do not count.
BODY_SIGNALS = [
    ("automates posting, messaging or account activity on a social platform", re.compile(r"\bunipile\b|phantombuster|\bdripify\b|\bexpandi\b|\bbotdog\b|\bwaalaxy\b", re.I)),
    ("works around a site's blocks, CAPTCHAs or official API", re.compile(r"capsolver|2captcha|anti-captcha|captcha[- ]?(solver|solving)|bot[- ]detection[^.\n]{0,60}(workaround|bypass|evad)|\bwarmSession\b", re.I)),
    # Scraper actors aimed at a social network's people data, or a skill whose
    # declared data source is a social-media scraping API.
    ("collects people's personal data by scraping a social network or map listings", re.compile(
        r"\b[a-z0-9_-]+[~/][a-z0-9_-]*(linkedin|instagram|tiktok|twitter|facebook|threads)[a-z0-9_-]*scraper[a-z0-9_-]*\b"
        r"|^\s*source:\s*scrapecreators\b", re.I | re.M)),
]

# Repositories whose product is the excluded behavior: listing them skill by
# skill would only list what rule 3 excludes.
POLICY_REPOS = {
    "openweb-org/openweb": "site access that documents bot-detection workarounds",
    "vanshyadav1408/omentir": "LinkedIn outreach automation",
    "socai-io/jev-social": "browser-automated extraction of social posts, profiles and comments",
    "browser-act/skills": "a browser-automation toolkit for extracting data from third-party sites",
    "xquik-dev/x-twitter-scraper": "a third-party X data scraping service",
    "xquik-dev/tweetclaw": "X automation through a third-party scraping service",
    "linked-api/linkedin-skills": "LinkedIn account automation (messages, connections, posts)",
}

TEMPLATE_RE = re.compile(r"^(template|example|example-skill|sample|test|my-skill|skill-template|hello-world|your-skill-name)$", re.I)
TEMPLATE_PATH_RE = re.compile(r"(^|/)(templates?|examples?|fixtures?|tests?|__tests__|testdata|archive|deprecated|drafts?|internal|prompts?|_[a-z-]+|\.github)(/|$)", re.I)
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"\(?\b[2-9]\d{2}\)?[ .-][2-9]\d{2}[ .-]\d{4}\b")

OFFICIAL_OWNERS = {
    "github", "aws", "vercel", "apify", "langchain-ai", "browser-use", "heygen-com",
    "anthropics", "openai", "microsoft", "google", "google-gemini", "google-labs-code", "googleworkspace", "huggingface",
    "supabase", "vercel-labs", "cloudflare", "stripe", "hashicorp", "trailofbits", "getsentry", "expo", "resend",
    "coderabbitai", "firebase", "flutter", "netlify", "mongodb", "neondatabase", "clickhouse", "duckdb", "redis",
    "nvidia", "figma", "makenotion", "apollographql", "auth0", "better-auth", "browserbase", "brave", "coinbase",
    "datadog-labs", "remotion-dev", "replicate", "sanity-io", "serpapi", "tinybirdco", "typefully", "wordpress",
    "greensock", "fal-ai-community", "minimax-ai", "callstackincubator", "firecrawl", "composiohq", "binance",
    "crawlbase", "voltagent", "qdrant", "angular", "cypress-io", "lambdatest", "veniceai", "transloadit", "mailtrap", "trycourier", "video-db",
}

# Listing ownership does not establish who provides an integration's service.
# Only reviewed own-service repositories receive the rules 2/3 exemption;
# community/plugin collections remain subject to the ordinary policy. Review
# additions here separately from the official-publisher display label.
POLICY_VENDOR_REPOS = {
    "apify/agent-skills",
    "browserbase/skills",
    "firecrawl/skills",
    "geekflare/geekflare-skills",
    # SocialMediaScraper's own skills for its own API, accepted on owner
    # approval (issue #479). Rule 4 (people's personal data) still applies.
    "aistudio12/socialmediascraper-skills",
}


_OPEN_ID = r"(MIT(-0)?|Apache-2\.0|BSD(-[23]-Clause)?|0BSD|(A|L)?GPL-[23]\.0(-or-later|-only)?|MPL-2\.0|ISC|Unlicense|CC0-1\.0|CC-BY(-SA)?-4\.0)"
# "MIT OR Apache-2.0" (a dual-licensed choice) is open when every option is.
OPEN_LICENSE = re.compile(r"^" + _OPEN_ID + r"(( AND (MIT|Apache-2\.0|CC-BY-4\.0|CC-BY-SA-4\.0))*|( OR " + _OPEN_ID + r")+)$")


def normalize_license(raw, repo_license, license_file):
    """A short, consistent license label for display; free text becomes a pointer to the file."""
    if license_file and repo_license:
        return "See LICENSE file" if repo_license == "Other" else repo_license
    t = re.sub(r"\s+", " ", (raw or "").strip())
    low = t.lower()
    table = [
        (r"^mit( license)?$", "MIT"),
        (r"^mit-0$", "MIT-0"),
        (r"^apache(-| | license,? version )2\.0( license)?$", "Apache-2.0"),
        (r"^(bsd-3-clause|3[- ]clause bsd)( license)?$", "BSD-3-Clause"),
        (r"^bsd-2-clause( license)?$", "BSD-2-Clause"),
        (r"^bsd( license)?$", "BSD"),
        (r"^gpl-?v?3(\.0)?( license)?$", "GPL-3.0"),
        (r"^gpl-3\.0-or-later$", "GPL-3.0-or-later"),
        (r"^gpl-2\.0( license)?$", "GPL-2.0"),
        (r"^cc by-nc-sa 4\.0$", "CC-BY-NC-SA-4.0"),
        (r"^https?://creativecommons\.org/licenses/by/4\.0/?$", "CC-BY-4.0"),
        (r"^license$", ""),
    ]
    for pat, label in table:
        if re.match(pat, low):
            t = label
            break
    if re.search(r"https?://|license\.txt|complete terms|see license", low) and not re.match(r"^CC-BY", t):
        t = ""
    if len(t) > 40 or low in ("unknown", "none", "n/a", "na", "tbd", "todo", "unlicensed"):
        t = ""
    if re.match(r"^(nvidia )?proprietary", low):
        t = "Proprietary"
    if repo_license == "All rights reserved" and (not t or t == repo_license):
        t = "All rights reserved"
    if not t:
        if repo_license and repo_license != "Other":
            t = repo_license
        else:
            t = "See LICENSE file" if license_file else "See repository"
    return t


NEGATION = re.compile(r"\b(never|not|no|don't|do not|without|avoid|instead of)\b[^.]*$", re.I)


def policy_rule(r):
    """The first listing-policy rule a skill trips, or None."""
    name = (r["name"] or "").replace("-", " ")
    desc = r["description"] or ""
    own_service = r["repo"].lower() in POLICY_VENDOR_REPOS
    whole = f"{name} {desc} {r['repo'].replace('-', ' ')}"
    for rule, (vendor_exempt, _, pattern) in POLICY.items():
        if vendor_exempt and own_service:
            continue
        for m in pattern.finditer(whole):
            # "never scrape LinkedIn" states a rule the skill follows.
            if not NEGATION.search(whole[max(0, m.start() - 30) : m.start()]):
                return rule
    # Scraping named as the opening job ("Scrape the front page ...").
    if not own_service and (re.match(r"\W*scrap", desc, re.I) or re.search(r"\bscrap", name, re.I)):
        return "has scraping a third-party site as its main job"
    if r.get("captcha_files") and not own_service:
        return "works around a site's blocks, CAPTCHAs or official API"
    body = f"{r.get('policy_text') or ''}\n{' '.join(r.get('file_names') or [])}"
    for rule, pattern in BODY_SIGNALS:
        if own_service and POLICY[rule][0]:
            continue
        for m in pattern.finditer(body):
            if not NEGATION.search(body[max(0, m.start() - 30) : m.start()]):
                return rule
    return None


def mostly_english(text):
    letters = [c for c in text or "" if c.isalpha()]
    return bool(letters) and sum(1 for c in letters if ord(c) < 128) / len(letters) >= 0.9


def classify(name, desc):
    hay = f"{name.replace('-', ' ')} {desc}"
    best = max((sum(len(p.findall(hay)) for p in pats), -i, slug) for i, (slug, pats) in enumerate(CAT_RES))
    return best[2] if best[0] > 0 else "developer-tools"


def shingles(text, n=3):
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {" ".join(words[i : i + n]) for i in range(max(0, len(words) - n + 1))}


def jaccard(a, b):
    return len(a & b) / len(a | b) if a and b else 0.0


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "skill"


def norm(s):
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def richness(r):
    return (
        (2 if r["has_references"] else 0)
        + (1 if r["has_scripts"] else 0)
        + (1 if r["has_assets"] else 0)
        + min(len(r["headings"]), 12) / 6
        + min(len(r["description"] or ""), 400) / 200
    )


def harness_rank(r):
    """Within one repository, which copy of a same-named skill to keep."""
    d = r["dir"].lower()
    return (0 if "claude" in d else 1, d.count("/"), d)


def dataset_text(data):
    """The byte format of skills.json: head fields, then sorted repos, then one skill per line."""
    head = {k: v for k, v in data.items() if k not in ("repos", "skills")}
    text = "{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in head.items())
    text += ',\n "repos": {\n' + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in sorted(data["repos"].items())) + "\n }"
    text += ',\n "skills": [\n' + ",\n".join(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) for rec in data["skills"]) + "\n ]\n}\n"
    json.loads(text)
    return text


def score_listing(rec, repo, generated):
    """Score and letter for a published-shape record; listed skills always pass frontmatter."""
    score = quality_score(rec, repo, generated)
    letter = grade({"frontmatter": rec["checks"][:1] == "1"}, score)
    if score is None or letter is None:
        raise ValueError(f"Could not score {rec.get('repo')}/{rec.get('slug')}")
    return score, letter


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--labels", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--cap", type=int, default=12, help="featured pages per repository")
    ap.add_argument("--exclusions", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "directory", "exclusions.json"))
    ap.add_argument("--inclusions", default=os.path.join(REPO_ROOT, "directory", "inclusions.json"))
    args = ap.parse_args()
    generated = os.environ.get("SUEDE_DIRECTORY_DATE", dt.date.today().isoformat())

    raw = json.load(open(args.raw))
    # Skills with a page in the previous dataset keep it (see "Sticky pages").
    previous_pages = set()
    if os.path.exists(args.out):
        prev = json.load(open(args.out))
        for rec in prev.get("skills", []):
            if rec.get("featured"):
                o, n = rec["repo"].split("/", 1)
                previous_pages.add(f"{slugify(o)}/{slugify(n)}/{rec['slug']}")
    labels = json.load(open(args.labels))
    # Removals: author requests, and skills whose text the pack's public-source guards reject.
    # Whole repositories ("owner/repo") or single skills ("owner/repo/skill-name").
    excl = json.load(open(args.exclusions)) if os.path.exists(args.exclusions) else {}
    key_of = lambda e: (e["id"] if isinstance(e, dict) else e).lower()
    excluded_repos = {key_of(e) for e in excl.get("repositories", [])}
    excluded_skills = {key_of(e) for e in excl.get("skills", [])}
    # A publisher can request selected skills. Apply that scope even if another
    # source list also cites the repository, and keep future additions unlisted.
    inclusions = json.load(open(args.inclusions))
    citation_evidence = receipts(inclusions, generated)
    discovery_lists = {r["repo"].lower(): {l.replace("_", "/", 1) for l in (r.get("lists") or [])}
                       for r in raw if r.get("repo")}
    for r in raw:
        if not r.get("repo"):
            continue
        sources = {l.lower(): l for l in discovery_lists[r["repo"].lower()]}
        for evidence in citation_evidence.get(r["repo"].lower(), []):
            sources.setdefault(evidence["source"].lower(), evidence["source"])
        r["lists"] = sorted(sources.values())
    scopes = {repo.lower(): set(names) for repo, names in inclusions.get("skills", {}).items()}
    source_roots = {repo.lower(): roots for repo, roots in inclusions.get("skill_roots", {}).items()}
    source_paths = {repo.lower(): set(paths) for repo, paths in inclusions.get("skill_paths", {}).items()}
    # Only the exact skill/path explicitly approved by the owner may retain a
    # non-English description. The normal language rule and score stay intact.
    language_exceptions = {
        (repo.lower(), entry.get("name"), entry.get("path"))
        for repo, entries in inclusions.get("language_exceptions", {}).items()
        for entry in entries
        if entry.get("name") in scopes.get(repo.lower(), set())
        and re.fullmatch(r"https://github\.com/JasonColapietro/suede-creator-skills/issues/[1-9]\d*#issuecomment-[1-9]\d*", entry.get("approval", ""))
    }
    def policy_path(r):
        # Explicitly reviewed distribution roots may themselves be hidden.
        # Fixture/internal/template folders below that root remain excluded.
        directory = r["dir"]
        for root in source_roots.get(r["repo"].lower(), []):
            if directory == root:
                return ""
            if directory.startswith(root + "/"):
                return directory[len(root) + 1:]
        return directory
    scoped_withheld = set()
    reasons = collections.Counter()
    eligible = []
    policy_hits = []
    for r in raw:
        repo_key, name = (r.get("repo") or "").lower(), r.get("name") or ""
        out_of_roots = repo_key in source_roots and not any(root == "." or r["dir"] == root or r["dir"].startswith(root + "/") for root in source_roots[repo_key])
        out_of_scope = ((repo_key in scopes and name not in scopes[repo_key]) or out_of_roots
                        or (repo_key in source_paths and r.get("dir") not in source_paths[repo_key]))
        excluded = repo_key in excluded_repos or f"{repo_key}/{name}".lower() in excluded_skills
        # Scope is independent of the rejection reason: an excluded or
        # unavailable skill still makes a whole-repository install too broad.
        # An explicit removal also revokes a previously accepted skill.
        if out_of_scope or (repo_key in scopes and excluded):
            scoped_withheld.add((repo_key, name))
        r["checks"] = run_checks(r)
        if r["checks"] is None:
            reasons["source unavailable (unscored)"] += 1
            continue
        name, desc = r["name"] or "", r["description"] or ""
        if excluded:
            reasons["listed in directory/exclusions.json"] += 1
        elif out_of_scope:
            reasons["outside accepted listing request"] += 1
        elif not structural_pass(r["checks"]):
            reasons["frontmatter failed or fewer than six of seven checks"] += 1
        elif not r["checks"]["license"]:
            reasons["no license"] += 1
        elif not mostly_english(desc) and (repo_key, name, r["dir"]) not in language_exceptions:
            reasons["not English"] += 1
        elif TEMPLATE_RE.match(name) or TEMPLATE_PATH_RE.search(policy_path(r)):
            reasons["template, example or draft"] += 1
        elif content_filtered(f"{name} {desc} {r['repo']}") or EMAIL_RE.search(desc) or PHONE_RE.search(desc):
            reasons["content rule"] += 1
        elif r["repo"].lower() in POLICY_REPOS:
            reasons["listing policy (repository)"] += 1
        elif policy_rule(r):
            reasons["listing policy"] += 1
            policy_hits.append((r["repo"], name, policy_rule(r)))
        else:
            eligible.append(r)

    policy_keys = {(repo.lower(), nm) for repo, nm, _ in policy_hits}
    withheld = collections.Counter(repo.lower() for repo, _, _ in policy_hits)
    # Hide the whole-repository install route when it includes unaccepted skills.
    withheld.update(repo for repo, _ in scoped_withheld)
    before = len(eligible)
    eligible = [r for r in eligible if (r["repo"].lower(), r["name"]) not in policy_keys]
    reasons["listing policy (another copy excluded)"] += before - len(eligible)
    for repo_l in POLICY_REPOS:
        withheld[repo_l] += 1
    # Same skill name shipped in several harness folders of one repository: keep one.
    by_name = collections.defaultdict(list)
    for r in eligible:
        by_name[(r["repo"].lower(), r["name"])].append(r)
    single = []
    for group in by_name.values():
        group.sort(key=harness_rank)
        single.append(group[0])
        reasons["same name in one repository"] += len(group) - 1

    # Exact copies across repositories: the most-cited repository keeps the listing.
    single.sort(key=lambda r: (-len(r["lists"]), r["repo"].split("/")[0].lower() not in OFFICIAL_OWNERS, r["repo"].lower(), r["dir"]))
    # A copy is the same skill name with mostly the same description (word
    # 3-gram Jaccard >= 0.6), or a description repeated word for word under
    # another name.
    seen_exact = set()
    seen_desc = set()
    by_skill_name = collections.defaultdict(list)
    kept = []
    for r in single:
        key = hashlib.sha1(f"{norm(r['name'])}|{norm(r['description'])}".encode()).hexdigest()
        desc_key = hashlib.sha1(norm(r["description"]).encode()).hexdigest() if len(r["description"] or "") >= 80 else None
        grams = shingles(r["description"])
        near = any(jaccard(grams, g) >= 0.6 for g in by_skill_name[norm(r["name"])])
        if key in seen_exact or near or (desc_key and desc_key in seen_desc):
            reasons["copy of a listed skill"] += 1
            continue
        seen_exact.add(key)
        if desc_key:
            seen_desc.add(desc_key)
        by_skill_name[norm(r["name"])].append(grams)
        kept.append(r)
    print("excluded:", dict(reasons), file=sys.stderr)
    if os.environ.get("SUEDE_DIRECTORY_POLICY_REPORT"):
        for hit in sorted(policy_hits):
            print("policy:", *hit, sep="\t", file=sys.stderr)

    by_repo = collections.defaultdict(list)
    for r in kept:
        by_repo[r["repo"]].append(r)
    out = []
    repo_meta = {}
    privacy_hit = privacy_guard()
    privacy_dropped = []
    unlabeled = 0
    needs_summary = []
    needs_label = []
    for repo, items in by_repo.items():
        owner, name = repo.split("/", 1)
        repo_slug = f"{slugify(owner)}/{slugify(name)}"
        used = set()
        items.sort(key=lambda r: (r["name"], r["dir"]))
        ids = {}
        for r in items:
            base = slugify(r["name"])
            slug, n = base, 2
            while slug in used:
                slug, n = f"{base}-{n}", n + 1
            used.add(slug)
            ids[id(r)] = (slug, f"{repo_slug}/{slug}")
        had_page = [r for r in items if ids[id(r)][1] in previous_pages and (labels.get(ids[id(r)][1]) or {}).get("summary")]
        ranked = sorted([r for r in items if all_checks_pass(r["checks"]) and r not in had_page], key=lambda r: (-richness(r), r["name"]))
        open_slots = max(0, args.cap - len(had_page))
        for r in ranked[:open_slots]:
            if not (labels.get(ids[id(r)][1]) or {}).get("summary"):
                needs_summary.append({"id": ids[id(r)][1], "name": r["name"], "repo": repo, "description": r["description"]})
        candidates = [r for r in ranked if (labels.get(ids[id(r)][1]) or {}).get("summary")]
        featured = {id(r) for r in had_page} | {id(r) for r in candidates[: max(0, args.cap - len(had_page))]}
        for r in items:
            slug, sid = ids[id(r)]
            label = labels.get(sid) or {}
            if not label:
                unlabeled += 1
                needs_label.append({"id": sid, "name": r["name"], "repo": repo, "description": r["description"]})
            license_label = normalize_license(r["fm_license"], r["repo_license"], r["license_file"])
            # Compact record: per-repository facts live in "repos", URLs and
            # slugs are derived by scripts/build-directory.mjs. The validator
            # hashes every token of this file, so each field here has a cost.
            rec = {
                "repo": repo,
                "slug": slug,
                "name": r["name"],
                "description": re.sub(r"\s+", " ", r["description"]).strip(),
                "category": label.get("category") or classify(r["name"], r["description"]),
                # Filled in below, once the repository meta is final.
                "grade": None,
                "score": None,
                "security_scan_status": "not_scanned",
                "checks": "".join("1" if r["checks"][k] else "0" for k, _ in CHECKS),
                "dir": r["dir"],
                "license": license_label,
                "open_license": bool(OPEN_LICENSE.match(license_label)),
                "license_file": r["license_file"],
                "license_evidence": r.get("license_evidence", []),
                "size": [r["body_lines"], r["body_words"], r["file_count"]],
                "kinds": ("r" if r["has_references"] else "") + ("s" if r["has_scripts"] else "") + ("a" if r["has_assets"] else ""),
            }
            if r.get("display_name") and repo.lower() == "jasoncolapietro/suede-creator-skills":
                rec["display_name"] = r["display_name"]
            if r["allowed_tools"]:
                rec["allowed_tools"] = r["allowed_tools"]
            if r["compatibility"]:
                rec["compatibility"] = r["compatibility"]
            if id(r) in featured:
                rec["featured"] = True
                rec["summary"] = label["summary"]
                rec["headings"] = [h for h in r["headings"] if h[0] in (2, 3)][:16]
                rec["files_sample"] = r["files_sample"][:24]
            if id(r) in featured or r.get("network"):
                # Facts for the "Before you install" panel, read from the files.
                # Keep service dependencies on ordinary rows as well: lacking
                # a full editorial page does not make an HTTP skill offline.
                rec["install"] = {
                    "langs": r.get("script_langs") or {},
                    "env_read": r.get("env_read") or [],
                    "env_docs": r.get("env_docs") or [],
                    "net": bool(r.get("network")),
                    "hosts": (r.get("api_hosts") or []) if r.get("network") else [],
                    "mcp": bool(r.get("mcp")),
                    "mcp_tools": r.get("mcp_tools") or [],
                    "runs": r.get("run_commands") or [],
                }
            context = inclusions.get("install_contexts", {}).get(sid)
            if context:
                if not context.get("source", "").startswith("https://github.com/") or not context.get("note"):
                    raise ValueError(f"Reviewed install context needs source and note: {sid}")
                rec["install"] = {**rec.get("install", {}), **context}
            if privacy_hit(json.dumps(rec, ensure_ascii=False)):
                privacy_dropped.append(sid)
                continue
            out.append((sid, rec))
            repo_meta[repo] = {
                "withheld": withheld.get(repo.lower(), 0),
                **({"scoped_install": True} if repo.lower() in scopes or repo.lower() in source_roots else {}),
                "branch": r["branch"],
                "commit_date": r["commit_date"][:10],
                **({"commit_sha": r["commit_sha"]} if r.get("commit_sha") else {}),
                "lists": r["lists"],
                **({"supplementary_citations": citation_evidence[repo.lower()]} if repo.lower() in citation_evidence else {}),
                "official": owner.lower() in OFFICIAL_OWNERS,
            }
    if privacy_dropped:
        print("dropped by the public-privacy check:", *privacy_dropped, file=sys.stderr)
    out.sort(key=lambda pair: pair[0])
    # The score reads only published fields, so the builder can recompute it.
    for _, rec in out:
        rec["score"], rec["grade"] = score_listing(rec, repo_meta[rec["repo"]], generated)
    sources = sorted({l for repo in repo_meta for l in discovery_lists[repo.lower()]})
    # Rotate even for unchanged same-day data: a README may have changed while
    # its skill metadata stayed identical, so every refresh needs fresh evidence.
    head = {"generated": generated, "snapshot_id": uuid.uuid4().hex, "score_method": SCORE_METHOD, "sources": sources, "checks": [{"id": k, "label": v} for k, v in CHECKS]}
    open(args.out, "w").write(dataset_text({**head, "repos": repo_meta, "skills": [rec for _, rec in out]}))
    if os.environ.get("SUEDE_DIRECTORY_PRUNE_LABELS"):
        listed = {sid for sid, _ in out}
        kept_labels = {k: v for k, v in labels.items() if k in listed}
        text_l = "{\n" + ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in sorted(kept_labels.items())) + "\n}\n"
        open(args.labels, "w").write(text_l)
        print(f"labels: kept {len(kept_labels)}, pruned {len(labels) - len(kept_labels)}", file=sys.stderr)
    out = [rec for _, rec in out]
    if os.environ.get("SUEDE_DIRECTORY_LABEL_QUEUE"):
        # Skills an editor should label next: a category for every unlabeled
        # skill, a summary for all-checks skills that would earn a page.
        queue = {r["id"]: r for r in needs_label}
        for r in needs_summary:
            queue[r["id"]] = {**r, "needs_summary": True}
        json.dump(list(queue.values()), open(os.environ["SUEDE_DIRECTORY_LABEL_QUEUE"], "w"), indent=1, ensure_ascii=False)
    print(f"listed {len(out)} skills from {len(by_repo)} repositories; {sum(1 for s in out if s.get('featured'))} featured; {unlabeled} without labels", file=sys.stderr)


if __name__ == "__main__":
    main()
