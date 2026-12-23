import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { siteUrl } from "@/lib/env";

/**
 * One variable family, used at two widths (see --font-display in globals.css).
 * A client's own typeface replaces it here and nowhere else.
 */
const app = Archivo({
  variable: "--font-app",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

// Identity comes from src/lib/brand.ts.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${BRAND.name} ${BRAND.descriptor}, ${BRAND.city}`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.tagline,
  openGraph: {
    siteName: `${BRAND.name} ${BRAND.descriptor}`,
    locale: "en_PK",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${app.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
