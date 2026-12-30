/** A line on a workflow run's page. */
export function annotate(level: 'warning' | 'error', title: string, text: string): void {
  const line = text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  console.log(`::${level} title=${title}::${line}`);
}
