import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The studio is a plain-module app in public/studio. It is the front page; the API routes and legal pages stay in src/app.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/studio/index.html" }], afterFiles: [], fallback: [] };
  },
  // These files never change under the same name. Everything else is checked on each visit, so an update is never half old.
  async headers() {
    const version = process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()); // public/studio/fresh.js compares it, so an open app notices an update
    return [{ source: "/", headers: [{ key: "X-Version", value: version }] }, ...["/studio/audio/:file*", "/studio/:file(three.core.min.js|three.module.min.js|instrument.woff2)"].map(source => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }))];
  },
  // Not permanent, so browsers forget them if the old pages ever come back.
  async redirects() {
    return [
      { source: "/piano", destination: "/#piano", permanent: false },
      { source: "/guitar", destination: "/#guitar", permanent: false },
      { source: "/library", destination: "/#learn", permanent: false },
    ];
  },
};

export default nextConfig;
