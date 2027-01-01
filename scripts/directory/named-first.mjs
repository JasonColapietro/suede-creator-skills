// The order of every ranked list for one job: the skills a topic page names
// first, the task shortlists, and what the build derives from them (summary,
// meta description, FAQ, FAQ structured data, tiles, llms.txt). One rule for
// every job:
//
//   Skills whose name or title matches the job come first, then the other
//   matches. Inside each group nothing changes: score, then the tie-break the
//   list already used.
//
// "Matches" means the job's own name pattern in directory/topics.json or
// directory/task-pages.json, the pattern that already decides which skills a
// list holds. There is no second keyword list and no per-skill exception, and
// the rule does not look at who publishes a skill. Pure functions.

// The sentence every ranked list prints under itself.
export const ORDER_RULE = "Skills whose name or title matches the job come first, then the other matches; each group runs from the highest Suede Skill Check score to the lowest.";

const ALNUM = /[a-z0-9]/i;

// A skill's name and title as one line of words.
export const nameText = (s) => `${s.name.replace(/[-_]+/g, " ")} ${s.display_name || ""}`;

// How a job's name pattern sits in a skill's name or title: "word" when a match
// starts a word ("seo" in seo-audit), "inside" when every match starts partway
// through one ("arize" in summarize, "slop" in unslop), null when none does.
export function nameMatch(re, s) {
  if (!re) return null;
  const text = nameText(s);
  let found = null;
  for (const m of text.matchAll(new RegExp(re.source, `${re.flags.replace("g", "")}g`))) {
    if (!m[0]) continue;
    if (!(ALNUM.test(m[0][0]) && ALNUM.test(text[m.index - 1] || ""))) return "word";
    found = "inside";
  }
  return found;
}

// Whether a skill is named for the job. A match that starts a word is enough.
// A match inside a longer word may be a coincidence of letters, so it counts
// only when the skill's summary matches the job too (`mentioned`).
export function isNamedFor(re, s, mentioned) {
  const where = nameMatch(re, s);
  return where === "word" || (where === "inside" && Boolean(mentioned));
}

// Puts named skills ahead and leaves the rest of the order to `tie`.
export const namedFirst = (isNamed, tie) => (a, b) => Number(isNamed(b)) - Number(isNamed(a)) || tie(a, b);

// The directory's score order: score, then curated-list citations, then id.
export const byScore = (a, b) => b.score - a.score || b.lists.length - a.lists.length || a.id.localeCompare(b.id);
