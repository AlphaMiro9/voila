import { codes, home, privacy } from "../i18n";

/** Every page for search engines. Which page is which language stands in the pages themselves (hreflang). */
export const GET = ({ site }: { site: URL }) =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...codes.map(home), ...codes.map(privacy)]
      .map((p) => `<url><loc>${new URL(p, site).href}</loc></url>`)
      .join("\n")}\n</urlset>\n`,
    { headers: { "content-type": "application/xml" } },
  );
