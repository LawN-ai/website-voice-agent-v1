import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@langfuse/tracing',
    '@langfuse/otel',
    '@opentelemetry/sdk-trace-node',
    '@opentelemetry/context-async-hooks',
    '@opentelemetry/api',
  ],
};

export default nextConfig;
