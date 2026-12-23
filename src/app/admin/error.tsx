'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function AdminError({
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
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-3xl">This page is not loading</h1>
      <p className="max-w-[60ch] text-text-muted">
        Usually this means the database cannot be reached. On Supabase&apos;s free plan a project
        that nobody uses for a week is paused; open the Supabase dashboard and press Restore. Nothing
        has been lost.
      </p>
      {error.digest && <p className="text-sm text-text-muted">Error reference: {error.digest}</p>}
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
