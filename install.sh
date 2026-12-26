#!/usr/bin/env bash
# Installs all skills into ~/.claude/skills/ and Suede Graph Flo XR's fixed agent
# profiles into ~/.claude/agents/.
# Syncs each pack skill folder exactly; skills in the target that are not part
# of this pack (personal skills, other packs) are never touched or deleted.
# Also refreshes other install surfaces when they exist on this machine:
# - If the target skills directory is itself a git checkout, it is pulled
#   (fast-forward only) before syncing so the pack lands on current state.
# - If this pack is installed as a Claude Code plugin, the marketplace clone
#   is pulled and the plugin is updated so sessions load the newest version.
# Both steps are best-effort: failures never break the file install.
set -euo pipefail
SKILLS_DIR="$(cd "$(dirname "$0")/skills" && pwd)"
AGENTS_DIR="$(cd "$(dirname "$0")/skills/suede-graph-flo-xr/agents" && pwd)"
TARGET="$HOME/.claude/skills"
AGENT_TARGET="$HOME/.claude/agents"
mkdir -p "$TARGET"
mkdir -p "$AGENT_TARGET"

if [ -e "$TARGET/.git" ]; then
  git -C "$TARGET" pull --ff-only -q 2>/dev/null \
    && echo "Pulled latest state of $TARGET before syncing" \
    || echo "Note: could not fast-forward $TARGET (offline, dirty, or diverged) — syncing pack skills anyway"
fi

# rsync keeps an up-to-date folder's files in place. Many Linux machines and
# containers ship without it, so fall back to replacing the pack's own folder.
sync_skill() {
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "$1/" "$2/"
  else
    rm -rf "${2:?}"
    cp -R "$1" "$2"
  fi
}

count=0
for dir in "$SKILLS_DIR"/*/; do
  name="$(basename "$dir")"
  sync_skill "${dir%/}" "$TARGET/$name"
  count=$((count + 1))
done
echo "Installed $count skills to $TARGET (non-pack skills left untouched)"

agent_count=0
for agent_file in "$AGENTS_DIR"/suede-graph-flo-xr-*.md; do
  cp -p "$agent_file" "$AGENT_TARGET/$(basename "$agent_file")"
  agent_count=$((agent_count + 1))
done
echo "Installed $agent_count Suede Graph Flo XR agent profiles to $AGENT_TARGET (other agents left untouched)"

MARKETPLACE_CLONE="$HOME/.claude/plugins/marketplaces/suede"
if [ -e "$MARKETPLACE_CLONE/.git" ]; then
  git -C "$MARKETPLACE_CLONE" pull --ff-only -q 2>/dev/null \
    && echo "Refreshed plugin marketplace clone at $MARKETPLACE_CLONE" \
    || echo "Note: could not refresh marketplace clone (offline or diverged)"
fi
if command -v claude >/dev/null 2>&1; then
  if claude plugin list 2>/dev/null | grep -q "suede-skills@suede"; then
    claude plugin update suede-skills@suede 2>/dev/null \
      && echo "Updated plugin suede-skills@suede (restart sessions to apply)" \
      || echo "Note: plugin update did not complete — run 'claude plugin update suede-skills@suede' manually"
  fi
fi
