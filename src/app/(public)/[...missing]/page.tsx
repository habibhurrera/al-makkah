import { notFound } from 'next/navigation';

export const metadata = { title: 'Page not found' };

/** Sends unmatched addresses to not-found.tsx, with the header and footer. */
export default function Missing() {
  notFound();
}
