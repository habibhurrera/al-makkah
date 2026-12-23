'use client';

import { useState } from 'react';

/** The phone's own share sheet where there is one, otherwise copies the link. */
export function ShareButton({ title, url, label = 'Share' }: { title: string; url?: string; label?: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function share() {
    const target = url ?? window.location.href;
    if (navigator.share) {
      // Rejects when the visitor closes the sheet, which is not a failure.
      await navigator.share({ title, url: target }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(target);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    setTimeout(() => setStatus('idle'), 2500);
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex h-11 items-center rounded-md border border-border-strong bg-surface px-4 text-sm font-semibold hover:border-ink-800"
    >
      <span role="status">
        {status === 'copied' ? 'Link copied' : status === 'failed' ? 'Could not copy' : label}
      </span>
    </button>
  );
}
