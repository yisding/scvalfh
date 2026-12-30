/**
 * A Markdown code block that the text in it cannot close, whatever a public site put there: the fence is longer than any run
 * of backticks in the text, and control characters are left out. Over `maxBytes` it keeps the lines that fit and says how
 * many it left out; GitHub refuses an issue of more than 65,536 characters.
 */
export function codeBlock(text: string, maxBytes = Infinity): string {
  const lines = text.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '').trimEnd().split('\n');
  let bytes = 0;
  const over = lines.findIndex((line) => (bytes += Buffer.byteLength(line) + 1) > maxBytes);
  const kept = over === -1 ? lines : [...lines.slice(0, over), `(${lines.length - over} more lines: see the run's log)`];
  const longest = Math.max(2, ...kept.flatMap((line) => (line.match(/`+/g) ?? []).map((run) => run.length)));
  const fence = '`'.repeat(longest + 1);
  return [fence, ...kept, fence].join('\n');
}
