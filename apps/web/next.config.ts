import type { NextConfig } from "next";
import { wgslTurbopackRule } from "@vgpu/wgsl/next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // vgpu: `.wgsl` shaders import as precompiled modules (brochure motion, src/components/motion).
  // Boards (medraw) lives on its own deploy; /boards and /app/boards hand off to it.
  async redirects() {
    return ["/boards", "/app/boards"].map((source) => ({ source, destination: "https://medraw.zenohosp.com", permanent: false }));
  },
  turbopack: {
    rules: {
      "*.wgsl": wgslTurbopackRule(),
    },
  },
};

export default nextConfig;
