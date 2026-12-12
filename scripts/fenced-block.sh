#!/usr/bin/env bash
# Print a text file as a Markdown code block that the text itself cannot close, for a GitHub issue's body or a run's
# summary (scripts/roster-check-issue.sh, .github/workflows/update-club-rosters-volleyball.yml). The weekly roster check's
# reports carry team and player names from a public site, and a name holding a run of backticks would end a fixed ``` fence
# and turn the rest of the report into Markdown:
#
#   scripts/fenced-block.sh <file> [max bytes] [what to say when the file is missing or empty]
#
#   - the fence is one backtick longer than the longest run of backticks in the text (three at least: CommonMark closes a
#     fence only with a run at least as long as the opening one);
#   - control characters are stripped, all but newline and tab (C0, DEL, and C1 as UTF-8 encodes them);
#   - with a max, the text is cut on a line boundary at or under that many bytes (never inside a character), and the cut
#     is said inside the block: "(cut: N more lines; see the run)".
set -euo pipefail

file="${1:-}"
max="${2:-0}"
missing="(the report did not run: see the run's log)"
[ -z "${3:-}" ] || missing="$3"
[[ "$max" =~ ^[0-9]+$ ]] || { echo "usage: scripts/fenced-block.sh <file> [max bytes] [missing text]" >&2; exit 2; }

text="$(mktemp)"
trap 'rm -f "$text"' EXIT
if [ -n "$file" ] && [ -s "$file" ]; then
  LC_ALL=C perl -pe 's/\xC2[\x80-\x9F]//g; s/[\x00-\x08\x0B-\x1F\x7F]//g' "$file" > "$text"
else
  printf '%s\n' "$missing" > "$text"
fi

# The longest run of backticks, by bytes (a backtick is one byte in UTF-8; awk is handed it as \140, so no backtick
# stands in this script's own command substitutions).
longest=$(LC_ALL=C awk '{ s = $0; while (match(s, /\140+/)) { if (RLENGTH > m) m = RLENGTH; s = substr(s, RSTART + RLENGTH) } } END { print m + 0 }' "$text")
n=$(( longest >= 3 ? longest + 1 : 3 ))
tick=$'\x60'
fence=''
for (( i = 0; i < n; i++ )); do fence+="$tick"; done

echo "$fence"
if [ "$max" -gt 0 ] && [ "$(wc -c < "$text")" -gt "$max" ]; then
  LC_ALL=C awk -v max="$max" '
    { n += length($0) + 1 }
    n <= max { print; kept++ }
    END { printf "(cut: %d more lines; see the run)\n", NR - kept }
  ' "$text"
else
  cat "$text"
  # A last line with no newline still ends before the fence.
  [ -z "$(tail -c 1 "$text")" ] || echo
fi
echo "$fence"
