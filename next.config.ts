import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: { "/*": ["./data/**"] },
};

export default config;
