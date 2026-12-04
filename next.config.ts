import type { NextConfig } from "next";

/* Old sitelink paths that used to serve the home page: each now goes to the page about that topic. 301 (not the
   308 that `permanent` gives) as the owner asked; Next keeps the query string (gclid, gbraid, wbraid, UTMs). */
const SITELINK_REDIRECTS = [
  { source: "/free-zone", destination: "/freezone" },
  { source: "/calculator", destination: "/cost-calculator" },
  { source: "/consultation", destination: "/consult" },
  { source: "/reviews", destination: "/services#reviews" },
  // The Services page was built at /xservicesx and now lives at /services. /xservicesx/ takes Next's usual 308 to
  // /xservicesx first (two hops), which the owner accepted rather than running the proxy on every request.
  { source: "/xservicesx", destination: "/services" },
  // The new accounting page was built at /accounting-new and replaced the old /accounting.
  { source: "/accounting-new", destination: "/accounting" },
];

/* TEMPORARY: preview builds of feat/accounting-new load GTM so tags can be tested there. Built from Vercel's own
   system variables (always present at build). Never true on Production. Remove before the swap. */
export const gtmPreview = (env: Record<string, string | undefined>) => env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "feat/accounting-new";

const nextConfig: NextConfig = {
  env: { BS_GTM_PREVIEW: gtmPreview(process.env) ? "1" : "" },
  // The dashboard reads its page template at run time (its Ad landings view borrows the styles from it too).
  outputFileTracingIncludes: { "/api/ads-report": ["./src/lib/adsReportPage.html"] },
  // Nothing on this subdomain goes in search results: the header also covers images, PDFs and other files the
  // pages' noindex tag can't reach. Crawling stays allowed so it is seen (src/app/robots.ts).
  async headers() {
    // A later rule wins for the same header. The team dashboard, its CSV and the API add nofollow and noarchive; the
    // landing pages keep plain noindex, so the Google Ads bot and links behave as before. The route handlers set the
    // same value, so whichever applies, the answer is the same.
    const report = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
    return [
      { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/ads-report", headers: report },
      { source: "/ads-conversions.csv", headers: report },
      { source: "/api/:path*", headers: report },
      { source: "/internal/:path*", headers: report },
    ];
  },
  async redirects() {
    return SITELINK_REDIRECTS.map((r) => ({ ...r, statusCode: 301 as const }));
  },
  async rewrites() {
    return [
      // Google Ads only fetches scheduled uploads from a URL ending in .csv.
      { source: "/ads-conversions.csv", destination: "/api/ads-conversions" },
      // The same data as a readable page for the team.
      { source: "/ads-report", destination: "/api/ads-report" },
    ];
  },
  images: {
    // Remote photography used by the hero, "Why Best Solution" and jurisdiction panels.
    remotePatterns: [
      { protocol: "https", hostname: "www.best-solution.ae" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
    qualities: [75, 85],
  },
};

export default nextConfig;
