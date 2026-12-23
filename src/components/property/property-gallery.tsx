'use client';

import Image from 'next/image';
import { useCallback, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

export type GalleryImage = { id: string; url: string; thumbnailUrl: string | null; alt: string };

/** Up to five photos on the page; every one of them full screen on click. */
export function PropertyGallery({ images }: { images: GalleryImage[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const step = useCallback(
    (by: number) => setIndex((current) => (current + by + images.length) % images.length),
    [images.length],
  );

  function open(at: number) {
    setIndex(at);
    setIsOpen(true);
    dialog.current?.showModal();
  }

  const shown = images.slice(0, images.length >= 5 ? 5 : images.length >= 3 ? 3 : 1);
  const current = images[index];

  return (
    <>
      <div
        className={cn(
          'relative grid gap-2 overflow-hidden rounded-lg md:h-[min(34rem,60vh)]',
          shown.length === 5 && 'md:grid-cols-4 md:grid-rows-2',
          shown.length === 3 && 'md:grid-cols-3 md:grid-rows-2',
        )}
      >
        {shown.map((image, at) => (
          <button
            key={image.id}
            type="button"
            onClick={() => open(at)}
            aria-label={`Open photo ${at + 1} of ${images.length}`}
            className={cn(
              'group relative aspect-[4/3] overflow-hidden bg-surface-sunken focus-visible:-outline-offset-4 focus-visible:outline-white md:aspect-auto',
              at === 0 ? shown.length > 1 && 'md:col-span-2 md:row-span-2' : 'hidden md:block',
            )}
          >
            <Image
              src={at === 0 ? image.url : (image.thumbnailUrl ?? image.url)}
              alt={image.alt}
              fill
              preload={at === 0}
              sizes={at === 0 ? '(min-width: 768px) 60vw, 100vw' : '25vw'}
              className="object-cover"
            />
          </button>
        ))}
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => open(0)}
            className="absolute right-3 bottom-3 h-11 rounded-md bg-surface px-4 text-sm font-semibold hover:bg-ink-100"
          >
            All {images.length} photos
          </button>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label="Photos"
        onClose={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
        onTouchStart={(event) => {
          touchX.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          const from = touchX.current;
          touchX.current = null;
          if (from === null) return;
          const moved = event.changedTouches[0].clientX - from;
          if (Math.abs(moved) > 50) step(moved < 0 ? 1 : -1);
        }}
        className="on-dark m-0 h-dvh max-h-none w-screen max-w-none bg-ink-950 text-white"
      >
        {isOpen && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-4 py-3">
              <p aria-live="polite" className="figures text-sm">
                {index + 1} of {images.length}
              </p>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="h-11 px-3 text-sm font-semibold hover:underline underline-offset-4"
              >
                Close
              </button>
            </div>
            <div className="relative flex-1">
              <Image key={current.id} src={current.url} alt={current.alt} fill sizes="100vw" className="object-contain" />
            </div>
            {images.length > 1 && (
              <div className="flex justify-center gap-3 p-4">
                {([[-1, 'Previous'], [1, 'Next']] as const).map(([by, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => step(by)}
                    className="h-11 w-32 rounded-md border border-ink-400 text-sm font-semibold hover:bg-ink-800"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
