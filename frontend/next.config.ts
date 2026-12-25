import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The studio is a plain-module app in public/studio. It is the front page; the API routes and legal pages stay in src/app.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/studio/index.html" }], afterFiles: [], fallback: [] };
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
