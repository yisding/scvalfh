/**
 * A status label's chip text and its tail: "Play-in game Oct 30 — a coin flip decides it" is the
 * head "Play-in game Oct 30" and the tail "a coin flip decides it". The chip shows the head;
 * /playoffs prints the tail under it, and the team page leaves it to the tiebreak note.
 */
export function splitStatusLabel(label: string): { head: string; tail: string | null } {
  const [head, ...rest] = label.split(' — ');
  return { head, tail: rest.length > 0 ? rest.join(' — ') : null };
}
