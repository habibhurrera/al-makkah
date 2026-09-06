import type { Metadata } from "next";
import { Geist, Geist_Mono, Playfair_Display } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/lib/brand";

/**
 * PLACEHOLDER TYPEFACES. Not a brand decision — these are stand-ins until the
 * client’s real brand fonts are supplied. Swapping them means changing this
 * file only: every component reads --font-sans / --font-display from tokens.
 */
const appSans = Geist({
  variable: "--font-app-sans",
  subsets: ["latin"],
  display: "swap",
});

const appDisplay = Playfair_Display({
  variable: "--font-app-display",
  subsets: ["latin"],
  display: "swap",
});

const appMono = Geist_Mono({
  variable: "--font-app-mono",
  subsets: ["latin"],
  display: "swap",
});

// Identity comes from src/lib/brand.ts — one file per client.
export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} ${BRAND.descriptor}`,
    template: `%s | ${BRAND.name} ${BRAND.descriptor}`,
  },
  description: BRAND.tagline,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${appSans.variable} ${appDisplay.variable} ${appMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
