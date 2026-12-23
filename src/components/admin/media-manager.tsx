'use client';

import { useActionState, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  deletePropertyMedia,
  importSubmissionMedia,
  reorderPropertyMedia,
} from '@/server/actions/media';
import type { ActionResult } from '@/server/actions/admin';
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '@/lib/storage';
import { ACCEPT_ATTRIBUTE, describeFile, fileProblem, putFile, shrinkPhoto } from '@/lib/upload';

export type GalleryItem = {
  id: string;
  url: string;
  /** Derived WebP thumbnail; null for videos and pre-thumbnail uploads. */
  thumbnailUrl: string | null;
  kind: string;
  isVideo: boolean;
  sortOrder: number;
};

export type SubmissionItem = {
  path: string;
  url: string | null;
  isVideo: boolean;
};

export function MediaManager({
  propertyId,
  gallery,
  submissionMedia,
}: {
  propertyId: string;
  gallery: GalleryItem[];
  submissionMedia: SubmissionItem[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [uploadState, setUploadState] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // One message for all three actions, so the latest result is the one shown.
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [, importAction, importing] = useActionState(async (_: null, form: FormData) => {
    const result = await importSubmissionMedia(null, form);
    // Left ticked, a second click would add the same photos again.
    if (result.ok) setSelected([]);
    setMessage(result);
    return null;
  }, null);
  const [, deleteAction] = useActionState(async (_: null, form: FormData) => {
    setMessage(await deletePropertyMedia(null, form));
    return null;
  }, null);
  const [, orderAction] = useActionState(async (_: null, form: FormData) => {
    setMessage(await reorderPropertyMedia(null, form));
    return null;
  }, null);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const chosen = Array.from(input.files ?? []);
    if (chosen.length === 0) return;

    const problem = chosen.map(fileProblem).find(Boolean);
    if (problem) {
      setUploadState(problem);
      input.value = '';
      return;
    }

    const send = (body: object) =>
      fetch('/api/admin/property-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId, ...body }),
      });

    setUploading(true);
    setUploadState('Preparing');
    try {
      const files = await Promise.all(chosen.map(shrinkPhoto));
      const signed = await send({ step: 'sign', files: files.map(describeFile) });
      const plan = await signed.json();
      if (!signed.ok) {
        setUploadState(plan.message ?? 'Upload failed.');
        return;
      }

      // One at a time, so the gallery ends up in the order they were chosen.
      let done = 0;
      for (const [index, file] of files.entries()) {
        const { path, url } = plan.uploads[index];
        const label = `File ${index + 1} of ${files.length}`;
        const arrived =
          url !== null &&
          (await putFile(url, file, (part) => setUploadState(`${label}, ${Math.round(part * 100)}%`)));
        if (arrived && (await send({ step: 'finish', path, type: file.type })).ok) done += 1;
      }
      setUploadState(
        done === files.length
          ? `Added ${done} ${done === 1 ? 'file' : 'files'}.`
          : `Added ${done} of ${files.length} files. Try the others again.`,
      );
      router.refresh();
    } catch {
      setUploadState('Could not reach the server.');
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {message && (
        <p
          role="status"
          className={`text-sm ${message.ok ? 'text-success-500' : 'text-danger-500'}`}
        >
          {message.message}
        </p>
      )}

      {/* ------------------------------------------------------ live gallery */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Listing gallery</h2>
          <span className="text-sm text-text-muted">
            {gallery.length === 0
              ? 'Nothing published yet'
              : `${gallery.length} ${gallery.length === 1 ? 'file' : 'files'}. The first is the cover.`}
          </span>
        </div>

        {gallery.length === 0 ? (
          <Card>
            <CardBody>
              <p className="text-sm text-text-muted">
                This listing has no photos. The website shows a drawing of
                the property type until you add some.
              </p>
            </CardBody>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((item, index) => (
              <Card key={item.id}>
                <div className="relative aspect-[4/3] bg-surface-sunken">
                  {item.isVideo ? (
                    <video src={item.url} className="size-full object-cover" muted />
                  ) : (
                    <Image
                      src={item.thumbnailUrl ?? item.url}
                      alt=""
                      fill
                      sizes="25vw"
                      className="object-cover"
                    />
                  )}
                  {index === 0 && (
                    <span className="absolute top-2 left-2">
                      <Badge tone="accent">Cover</Badge>
                    </span>
                  )}
                  {item.isVideo && (
                    <span className="absolute bottom-2 left-2">
                      <Badge tone="neutral">Video</Badge>
                    </span>
                  )}
                </div>
                <CardBody className="flex flex-wrap gap-1 p-3">
                  {index !== 0 && (
                    <form action={orderAction}>
                      <input type="hidden" name="mediaId" value={item.id} />
                      <input type="hidden" name="direction" value="cover" />
                      <Button type="submit" size="sm" variant="ghost">
                        Make cover
                      </Button>
                    </form>
                  )}
                  <form action={orderAction}>
                    <input type="hidden" name="mediaId" value={item.id} />
                    <input type="hidden" name="direction" value="up" />
                    <Button type="submit" size="sm" variant="ghost" aria-label="Move earlier">
                      ←
                    </Button>
                  </form>
                  <form action={orderAction}>
                    <input type="hidden" name="mediaId" value={item.id} />
                    <input type="hidden" name="direction" value="down" />
                    <Button type="submit" size="sm" variant="ghost" aria-label="Move later">
                      →
                    </Button>
                  </form>
                  <form action={deleteAction}>
                    <input type="hidden" name="mediaId" value={item.id} />
                    <Button type="submit" size="sm" variant="ghost" className="text-danger-500">
                      Remove
                    </Button>
                  </form>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* ----------------------------------------------- seller's submission */}
      {submissionMedia.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-2xl">Files the seller sent</h2>
            <p className="text-sm text-text-muted max-w-[70ch]">
              These are private and visible only to you. Tick the ones fit to
              publish — check for other people&apos;s watermarks, phone numbers
              burned into the image, and whether the photo actually shows this
              property. Publishing copies the file; the original stays here.
            </p>
          </div>

          <form action={importAction} className="flex flex-col gap-4">
            <input type="hidden" name="propertyId" value={propertyId} />
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {submissionMedia.map((item) => {
                const isSelected = selected.includes(item.path);
                return (
                  <label
                    key={item.path}
                    className={`relative block rounded-lg overflow-hidden border-2 cursor-pointer ${
                      isSelected ? 'border-accent' : 'border-border'
                    }`}
                  >
                    <input
                      type="checkbox"
                      name="paths"
                      value={item.path}
                      checked={isSelected}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked
                            ? [...current, item.path]
                            : current.filter((path) => path !== item.path),
                        )
                      }
                      className="absolute top-2 left-2 z-10 size-5"
                    />
                    <div className="relative aspect-[4/3] bg-surface-sunken">
                      {item.url === null ? (
                        <div className="grid place-items-center size-full text-xs text-text-subtle">
                          Preview unavailable
                        </div>
                      ) : item.isVideo ? (
                        <video src={item.url} controls className="size-full object-cover" />
                      ) : (
                        // Signed URLs are short-lived and one-off, so they are
                        // not worth routing through the image optimiser.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.url}
                          alt="Submitted by the seller"
                          className="size-full object-cover"
                        />
                      )}
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={selected.length === 0 || importing}
                aria-busy={importing}
              >
                {importing
                  ? 'Publishing…'
                  : `Publish ${selected.length || ''} selected file${selected.length === 1 ? '' : 's'}`}
              </Button>
              {selected.length > 0 && (
                <Button type="button" variant="ghost" onClick={() => setSelected([])}>
                  Clear selection
                </Button>
              )}
            </div>
          </form>
        </section>
      )}

      {/* ---------------------------------------------------- direct upload */}
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Upload your own photos</h2>
        <p className="text-sm text-text-muted max-w-[70ch]">
          Photos taken by your own team go straight onto the listing. Images up to{' '}
          {MAX_IMAGE_BYTES / 1_048_576} MB, video up to{' '}
          {MAX_VIDEO_BYTES / 1_048_576} MB.
        </p>
        <input
          type="file"
          multiple
          accept={ACCEPT_ATTRIBUTE}
          onChange={upload}
          disabled={uploading}
          className="block w-full text-sm file:mr-4 file:h-11 file:rounded-md file:border-0 file:bg-accent file:px-5 file:text-sm file:font-medium file:text-accent-text hover:file:bg-accent-hover"
        />
        <p role="status" className="text-sm text-text-muted">{uploadState}</p>
      </section>
    </div>
  );
}
