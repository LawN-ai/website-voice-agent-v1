import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@langfuse/tracing',
    '@langfuse/otel',
    '@opentelemetry/sdk-trace-node',
    '@opentelemetry/context-async-hooks',
  ],
};

export default nextConfig;
