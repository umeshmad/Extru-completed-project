import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typedRoutes: true,
  // Disable React Compiler temporarily to fix build errors
  // reactCompiler: true,
  transpilePackages: ["@extru/ui", "@extru/api", "@extru/auth", "@extru/env"],
  serverExternalPackages: ["elysia", "@elysiajs/eden"],
  // Skip static generation during build for all pages
  // This is a dynamic dashboard app that requires runtime data
  output: 'standalone',
};

export default nextConfig;
