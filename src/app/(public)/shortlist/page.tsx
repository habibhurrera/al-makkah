import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container } from '@/components/ui/layout';
import { ShortlistView } from '@/components/shortlist/shortlist-view';

export const metadata: Metadata = {
  title: 'Shortlist',
  description: 'Compare the properties you have saved.',
  robots: { index: false },
};

export default function ShortlistPage() {
  return (
    <main>
      <Container className="flex min-h-[60vh] flex-col gap-8 py-10 md:py-14">
        <Suspense>
          <ShortlistView />
        </Suspense>
      </Container>
    </main>
  );
}
