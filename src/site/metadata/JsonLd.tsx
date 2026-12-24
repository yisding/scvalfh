import type { JsonLdNode } from './structured-data';

/**
 * One `<script type="application/ld+json">` (src/site/metadata/structured-data.ts builds the node).
 * Rendered from the page component, the place node_modules/next/dist/docs/01-app/02-guides/json-ld.md
 * recommends; plain JSX, so the Next and vinext builds print it alike.
 *
 * Every `<` is written as `\u003c`. The node carries free text a coach or MaxPreps wrote (a venue
 * name), and a literal `</script>` in it would end the tag and put the rest of the string
 * into the page as markup. JSON parsers read `\u003c` back as `<`, so the data is unchanged.
 */
export default function JsonLd({ data }: { data: JsonLdNode }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
