/**
 * `/updated.json`: when the scores were last read, which every page asks for once it has loaded
 * (src/site/layout/UpdatedTime.tsx). It is not in the pages, or every refresh would change every one of them.
 *
 * `force-static`, so the build writes it beside the pages it speaks for; on Cloudflare it is a file of its own, which the
 * Worker never sees (scripts/bundler/plain-files.ts). The data is imported only when it is asked for
 * (docs/deployment.md, "Start-up").
 */
export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
  const { updated } = await import('../../src/site/layout/updated');
  return Response.json(updated());
}
