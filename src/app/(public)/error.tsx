'use client';

import { useEffect } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';

export default function PublicError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main>
      <Container className="flex min-h-[60vh] flex-col items-start justify-center gap-5 py-16">
        <h1 className="font-display text-4xl">This page is not loading</h1>
        <p className="max-w-[48ch] text-lg text-text-muted">
          The fault is on our side. Try again in a moment, or send us a message and we will help you
          directly.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={retry}>Try again</Button>
          <ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>
        </div>
      </Container>
    </main>
  );
}
