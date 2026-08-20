import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native Argon2 binding cannot be bundled.
  serverExternalPackages: ["@node-rs/argon2"],
  // The Next.js "N" badge sits on the bottom-left and covers the Home tab
  // in Cursor's narrow in-IDE browser. Errors still overlay when they happen.
  devIndicators: false,
};

export default nextConfig;
