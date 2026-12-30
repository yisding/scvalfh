#!/usr/bin/env bash
# Print a text file as a Markdown code block that the text itself cannot close, for a GitHub issue's body or a run's
# summary (scripts/refresh/ncva-refresh-issue.sh, .github/workflows/update-data-ncva.yml). The league's reports carry
# names from a public site, and a name holding a run of backticks would end a fixed ``` fence and turn the rest of the
# report into Markdown (scripts/lib/markdown.ts does the same for the TypeScript reports):
#
#   scripts/refresh/fenced-block.sh <file> [max bytes] [what to say when the file is missing or empty]
#
#   - the fence is one backtick longer than the longest run of backticks in the text (three at least: CommonMark closes
#     a fence only with a run at least as long as the opening one);
#   - control characters are stripped, all but newline and tab (C0, DEL, and C1 as UTF-8 encodes them);
#   - with a max, the whole block (both fences and the cut notice included) is at or under that many bytes: the text is
#     cut on a line boundary (never inside a character), and the cut is said inside the block: "(cut: N more lines; see
#     the run)". The fence is sized from the text kept.
set -euo pipefail

file="${1:-}"
max="${2:-0}"
missing="(the report did not run: see the run's log)"
[ -z "${3:-}" ] || missing="$3"
[[ "$max" =~ ^[0-9]+$ ]] || { echo "usage: scripts/refresh/fenced-block.sh <file> [max bytes] [missing text]" >&2; exit 2; }

text="$(mktemp)"
body=''
trap 'rm -f "$text" ${body:+"$body"}' EXIT
if [ -n "$file" ] && [ -s "$file" ]; then
  LC_ALL=C perl -pe 's/\xC2[\x80-\x9F]//g; s/[\x00-\x08\x0B-\x1F\x7F]//g' "$file" > "$text"
else
  printf '%s\n' "$missing" > "$text"
fi

# The fence for a text: one backtick longer than its longest run of backticks, by bytes, three at least (a backtick is
# one byte in UTF-8; awk is handed it as \140, so no backtick stands in this script's own command substitutions).
fence_for() {
  local longest n i out=''
  longest=$(LC_ALL=C awk '{ s = $0; while (match(s, /\140+/)) { if (RLENGTH > m) m = RLENGTH; s = substr(s, RSTART + RLENGTH) } } END { print m + 0 }' "$1")
  n=$(( longest >= 3 ? longest + 1 : 3 ))
  for (( i = 0; i < n; i++ )); do out+=$'\x60'; done
  printf '%s' "$out"
}

# What goes inside the fences: the text, ending in a newline, or, when the whole block (both fences included) would
# pass the max, the lines that fit with room kept for the fences and the cut notice, then the notice.
body="$(mktemp)"
cat "$text" > "$body"
[ -z "$(tail -c 1 "$body")" ] || echo >> "$body"
upper="$(fence_for "$body")"
if [ "$max" -gt 0 ] && [ $(( $(wc -c < "$body") + 2 * (${#upper} + 1) )) -gt "$max" ]; then
  # The fence of the whole text is the longest the kept part can need (a cut only drops lines); 64 bytes hold the
  # notice.
  budget=$(( max - 2 * (${#upper} + 1) - 64 ))
  [ "$budget" -ge 0 ] || budget=0
  LC_ALL=C awk -v max="$budget" '
    { n += length($0) + 1 }
    n <= max { print; kept++ }
    END { printf "(cut: %d more lines; see the run)\n", NR - kept }
  ' "$text" > "$body"
fi
# Sized from what is kept: a long run of backticks on a line the cut dropped does not widen the fence.
fence="$(fence_for "$body")"
echo "$fence"
cat "$body"
echo "$fence"
