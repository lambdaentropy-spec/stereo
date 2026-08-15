import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Forward client-side console output to the dev server terminal.
  logging: { browserToTerminal: true },
};

export default nextConfig;
