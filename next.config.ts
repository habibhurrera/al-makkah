import type { NextConfig } from "next";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : undefined;

/** A local stand-in for Supabase, used when testing without the real project. */
const isLocalSupabase =
  supabase?.hostname === "localhost" || supabase?.hostname === "127.0.0.1";

/**
 * Static security headers.
 *
 * The Content-Security-Policy is NOT here: the admin one carries a per-request
 * nonce, so both are built in src/proxy.ts from src/lib/security/csp.ts.
 * Everything in this list is the same on every response and belongs here.
 */
const securityHeaders = [
  // Stop MIME sniffing turning an uploaded file into executable script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // No framing: blocks clickjacking of the admin area. Superseded by the CSP's
  // frame-ancestors, kept for browsers that predate it.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The sell form offers "use my current location", so this origin - and only
  // this origin - may ask. Nothing here needs the other device APIs.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), payment=()",
  },
  // HTTPS only, once the domain is live. Vercel serves HTTPS by default.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // sharp is a native module: bundling it would break the thumbnail generator
  // in src/lib/images.ts on the server.
  serverExternalPackages: ["sharp"],
  images: {
    formats: ["image/avif", "image/webp"],
    // Only property media from our own Supabase project may be optimised.
    // Without this allowlist the image optimiser can be pointed at any host.
    remotePatterns: supabase
      ? [
          {
            protocol: isLocalSupabase ? "http" : "https",
            hostname: supabase.hostname,
            port: supabase.port,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
