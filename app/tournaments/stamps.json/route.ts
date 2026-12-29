/**
 * `/tournaments/stamps.json`: a stamp of each live event's scores, by its address, which an open page asks for every
 * minute to learn of newer ones (src/site/features/tournaments/event/freshness-poll.ts). `{}` in a build with no event.
 *
 * `force-static`, so the build writes it beside the pages it speaks for; on Cloudflare it is a file of its own, which
 * the Worker never sees (scripts/bundler/plain-files.ts). The data is imported only when it is asked for
 * (docs/deployment.md, "Start-up").
 */
export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
  const { liveStamps } = await import('../../../src/site/features/tournaments/event/live-stamps');
  return Response.json(liveStamps());
}
