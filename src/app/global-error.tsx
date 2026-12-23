'use client';

import { useEffect } from 'react';
import { BRAND } from '@/lib/brand';

const BUTTON = {
  display: 'inline-block',
  padding: '13px 20px',
  borderRadius: 4,
  font: 'inherit',
  fontWeight: 600,
  textDecoration: 'none',
  cursor: 'pointer',
} as const;

/**
 * The last resort, and the site's 500 page. It replaces the whole document, so
 * it carries its own styles and needs nothing that could also be broken.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'grid',
          alignItems: 'center',
          background: '#fff',
          color: '#161d38',
          font: '18px/1.55 system-ui, sans-serif',
        }}
      >
        <title>{`This page is not loading | ${BRAND.name}`}</title>
        <main style={{ maxWidth: 560, padding: '40px 24px', margin: '0 auto' }}>
          <p style={{ margin: 0, fontWeight: 700 }}>{BRAND.name}</p>
          <h1 style={{ fontSize: 38, lineHeight: 1.1, letterSpacing: '-0.02em', margin: '28px 0 14px' }}>
            This page is not loading
          </h1>
          <p style={{ margin: '0 0 28px', color: '#5a6280' }}>
            The fault is on our side. Try again in a few minutes, or send us a message and we will
            help you directly.
          </p>
          <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {/* Plain links: a full page load is the point after a crash. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/contact" style={{ ...BUTTON, background: '#a92f2c', color: '#fff' }}>Contact us</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...BUTTON, color: '#161d38', boxShadow: 'inset 0 0 0 1px #8790aa' }}>Home page</a>
          </p>
        </main>
      </body>
    </html>
  );
}
