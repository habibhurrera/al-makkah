'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { focusFirstError, Honeypot } from '@/components/forms/honeypot';
import { AreaOptions, PurposeToggle } from '@/components/hero/hero-search';
import { AREA_UNIT_LABEL, AREA_UNIT_ORDER, convertArea, formatPkr } from '@/lib/units';
import { MAX_FILES_PER_SUBMISSION, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '@/lib/storage';
import { ACCEPT_ATTRIBUTE, describeFile, fileProblem, putFile, shrinkPhoto } from '@/lib/upload';
import { PROPERTY_TYPE_LABEL } from '@/types/property';
import type { AreaUnit, PropertyType, Purpose } from '@/generated/prisma';

type FieldErrors = Record<string, string>;
type Picked = { id: string; file: File; preview: string | null };
type Sent = { reference: string; arrived: number; attempted: number };

const DRAFT_KEY = 'sell-draft';
const TYPES = ['HOUSE', 'PLOT', 'BUNGALOW', 'FLAT', 'APARTMENT', 'PORTION', 'COMMERCIAL'] as const;

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-x-16 gap-y-6 border-t border-border pt-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <legend className="sr-only">{title}</legend>
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-2xl">{title}</h2>
        {note && <p className="text-sm text-text-muted">{note}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </fieldset>
  );
}

export function SellerForm() {
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<'idle' | 'saving' | 'uploading'>('idle');
  const [progress, setProgress] = useState(0);
  const [sent, setSent] = useState<Sent | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  const [picked, setPicked] = useState<Picked[]>([]);
  const [fileNotes, setFileNotes] = useState<string[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState<'idle' | 'busy' | 'failed'>('idle');

  const [purpose, setPurpose] = useState<Purpose>('SALE');
  const [type, setType] = useState<PropertyType>('HOUSE');
  const [price, setPrice] = useState('');
  const [size, setSize] = useState('');
  const [unit, setUnit] = useState<AreaUnit>('SQ_YD');

  // Restore what was typed before a closed tab or a phone call. Kept on this
  // device, and deleted once the property is sent.
  useEffect(() => {
    let draft: Record<string, string>;
    try {
      draft = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? '{}');
    } catch {
      return;
    }
    for (const [name, value] of Object.entries(draft)) {
      const field = form.current?.elements.namedItem(name);
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLSelectElement ||
        field instanceof HTMLTextAreaElement
      ) {
        field.value = value;
      }
    }
    // Fields React controls have to be restored through their state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (draft.purpose === 'RENT') setPurpose('RENT');
    if (TYPES.includes(draft.type as (typeof TYPES)[number])) setType(draft.type as PropertyType);
    if (draft.expectedPrice) setPrice(draft.expectedPrice);
    if (draft.areaValue) setSize(draft.areaValue);
    if (AREA_UNIT_ORDER.includes(draft.areaUnit as AreaUnit)) setUnit(draft.areaUnit as AreaUnit);
  }, []);

  function saveDraft(event: FormEvent<HTMLFormElement>) {
    const draft: Record<string, string> = {};
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === 'string' && value && key !== 'website') draft[key] = value;
    }
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Storage blocked: the form still works, it just cannot be resumed.
    }
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const notes: string[] = [];
    const accepted: Picked[] = [];
    for (const file of Array.from(event.target.files ?? [])) {
      const problem = fileProblem(file);
      if (problem) notes.push(problem);
      else {
        accepted.push({
          id: crypto.randomUUID(),
          file,
          preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
        });
      }
    }
    const room = MAX_FILES_PER_SUBMISSION - picked.length;
    if (accepted.length > room) {
      notes.push(`You can send ${MAX_FILES_PER_SUBMISSION} files. The last ${accepted.length - room} were left out.`);
      accepted.slice(room).forEach(discard);
    }
    setPicked([...picked, ...accepted.slice(0, room)]);
    setFileNotes(notes);
    // Lets the same file be chosen again after it is removed.
    event.target.value = '';
  }

  function discard({ preview }: Picked) {
    if (preview) URL.revokeObjectURL(preview);
  }

  function locate() {
    if (!('geolocation' in navigator)) return setLocating('failed');
    setLocating('busy');
    navigator.geolocation.getCurrentPosition(
      ({ coords: found }) => {
        setCoords({ lat: Number(found.latitude.toFixed(6)), lng: Number(found.longitude.toFixed(6)) });
        setLocating('idle');
      },
      () => setLocating('failed'),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    setStep('saving');
    setErrors({});
    setMessage(null);

    const fields: Record<string, unknown> = Object.fromEntries(new FormData(target));
    if (coords) Object.assign(fields, { latitude: coords.lat, longitude: coords.lng });

    try {
      const files = await Promise.all(picked.map(({ file }) => shrinkPhoto(file)));
      const response = await fetch('/api/seller-submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields, files: files.map(describeFile) }),
      });
      const body = await response.json();
      if (!response.ok) {
        setErrors(body.fieldErrors ?? {});
        setMessage(body.message ?? 'Something went wrong. Please try again.');
        setStep('idle');
        focusFirstError(target);
        return;
      }

      // The property is saved from here on. Photos that fail are reported on
      // the next screen; they never undo the submission.
      setStep('uploading');
      let arrived = 0;
      const total = files.reduce((sum, file) => sum + file.size, 0) || 1;
      const done = files.map(() => 0);
      for (const [index, file] of files.entries()) {
        const url: string | null = body.uploads[index]?.url ?? null;
        if (!url) continue;
        const ok = await putFile(url, file, (fraction) => {
          done[index] = fraction * file.size;
          setProgress(done.reduce((a, b) => a + b, 0) / total);
        });
        if (ok) arrived += 1;
      }
      if (body.uploads.length > 0) {
        await fetch(`/api/seller-submissions/${body.id}/files`, { method: 'POST' }).catch(() => undefined);
      }

      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // See saveDraft.
      }
      picked.forEach(discard);
      setSent({ reference: body.reference, arrived, attempted: files.length });
      window.scrollTo({ top: 0 });
    } catch {
      setMessage('Could not reach us. Check your connection and try again. Nothing you typed is lost.');
      setStep('idle');
    }
  }

  if (sent) {
    return (
      <div role="status" className="flex max-w-[60ch] flex-col gap-5">
        <h2 className="font-display text-3xl">We have your property</h2>
        <p className="text-lg">
          Your reference is <strong className="figures">{sent.reference}</strong>. Quote it if you
          contact us.
        </p>
        <p className="text-text-muted">
          It is not on the website yet. We review it first and contact you if anything is missing.
        </p>
        {sent.arrived < sent.attempted && (
          <p className="rounded-md bg-warning-50 px-4 py-3 text-warning-500">
            {sent.arrived} of your {sent.attempted} files reached us. The rest did not upload, so
            please have them ready when we contact you.
          </p>
        )}
      </div>
    );
  }

  const isPlot = type === 'PLOT';
  const amount = Number(price);
  const yards = Number(size) > 0 ? convertArea(Number(size), unit, 'SQ_YD') : 0;
  const busy = step !== 'idle';

  return (
    <form ref={form} onSubmit={submit} onChange={saveDraft} noValidate className="flex flex-col gap-10">
      <Honeypot id="s-website" />

      <Group title="The property">
        <div className="max-w-sm">
          <PurposeToggle
            name="purpose"
            value={purpose}
            onChange={setPurpose}
            labels={{ SALE: 'Sell it', RENT: 'Rent it out' }}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="s-type" label="Type" required error={errors.type}>
            {(p) => (
              <Select {...p} name="type" value={type} onChange={(e) => setType(e.target.value as PropertyType)}>
                {TYPES.map((option) => (
                  <option key={option} value={option}>{PROPERTY_TYPE_LABEL[option]}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="s-area" label="Area" error={errors.area}>
            {(p) => (
              <Select {...p} name="area" defaultValue="" invalid={!!errors.area}>
                <option value="">Somewhere else, or not sure</option>
                <AreaOptions />
              </Select>
            )}
          </Field>
          <Field
            id="s-price"
            label={purpose === 'RENT' ? 'Monthly rent in rupees' : 'Asking price in rupees'}
            error={errors.expectedPrice}
          >
            {(p) => (
              <>
                <Input
                  {...p}
                  name="expectedPrice"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  invalid={!!errors.expectedPrice}
                />
                {/* Zeros are easy to miscount. Crore and lakh are not. */}
                <output htmlFor="s-price" className="figures min-h-6 text-sm text-text-muted">
                  {amount > 0 && formatPkr(amount)}
                </output>
              </>
            )}
          </Field>
          <div className="flex flex-col gap-1.5">
            <div className="grid grid-cols-[1fr_7.5rem] items-end gap-3">
              <Field id="s-size" label="Size" required error={errors.areaValue}>
                {(p) => (
                  <Input
                    {...p}
                    name="areaValue"
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    invalid={!!errors.areaValue}
                  />
                )}
              </Field>
              <Field id="s-unit" label="Unit">
                {(p) => (
                  <Select {...p} name="areaUnit" value={unit} onChange={(e) => setUnit(e.target.value as AreaUnit)}>
                    {AREA_UNIT_ORDER.map((option) => (
                      <option key={option} value={option}>{AREA_UNIT_LABEL[option]}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <output htmlFor="s-size s-unit" className="figures min-h-6 text-sm text-text-muted">
              {yards > 0 && unit !== 'SQ_YD' &&
                `${yards.toLocaleString('en-PK', { maximumFractionDigits: 1 })} sq yd`}
            </output>
          </div>
        </div>
        {!isPlot && (
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            {(
              [
                ['bedrooms', 'Bedrooms', 50],
                ['bathrooms', 'Bathrooms', 50],
                ['floors', 'Floors', 20],
              ] as const
            ).map(([key, label, max]) => (
              <Field key={key} id={`s-${key}`} label={label} error={errors[key]}>
                {(p) => (
                  <Input {...p} name={key} type="number" min={0} max={max} inputMode="numeric" invalid={!!errors[key]} />
                )}
              </Field>
            ))}
          </div>
        )}
        <Field id="s-desc" label="Description" hint="Condition, facing, what is close by, and anything a buyer would ask." error={errors.description}>
          {(p) => <Textarea {...p} name="description" rows={5} invalid={!!errors.description} />}
        </Field>
      </Group>

      <Group title="Where it is" note="Never shown to anyone outside our team before the listing is approved.">
        <Field id="s-address" label="Street, block or landmark" error={errors.addressLine}>
          {(p) => <Input {...p} name="addressLine" invalid={!!errors.addressLine} />}
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" onClick={locate} aria-busy={locating === 'busy'}>
            {locating === 'busy' ? 'Finding you' : coords ? 'Update location' : 'I am at the property now'}
          </Button>
          <p role="status" className="text-sm text-text-muted">
            {locating === 'failed'
              ? 'We could not get your location. The address is enough.'
              : coords
                ? 'Location added.'
                : 'Adds the exact spot from your phone. Optional.'}
          </p>
          {coords && (
            <button type="button" onClick={() => setCoords(null)} className="min-h-11 text-sm underline underline-offset-4">
              Remove
            </button>
          )}
        </div>
      </Group>

      <Group
        title="Photos and video"
        note={`Up to ${MAX_FILES_PER_SUBMISSION} files. Photos to ${MAX_IMAGE_BYTES / 1_048_576} MB, video to ${MAX_VIDEO_BYTES / 1_048_576} MB.`}
      >
        <label className="relative flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border-strong p-5 text-center hover:border-ink-800 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-900">
          <span className="font-semibold">{picked.length > 0 ? 'Add more' : 'Choose photos or video'}</span>
          <span className="text-sm text-text-muted">The front, the street, each room and the roof</span>
          <input
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            onChange={addFiles}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        {fileNotes.length > 0 && (
          <ul role="alert" className="text-sm text-danger-500">
            {fileNotes.map((note) => <li key={note}>{note}</li>)}
          </ul>
        )}
        {picked.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {picked.map((item) => (
              <li key={item.id} className="flex flex-col gap-1">
                <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-md bg-surface-sunken text-sm text-text-muted">
                  {item.preview ? (
                    // A local file being previewed; there is nothing to optimise.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.preview} alt="" className="size-full object-cover" />
                  ) : (
                    'Video'
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-text-muted">{item.file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => {
                      discard(item);
                      setPicked(picked.filter((other) => other.id !== item.id));
                    }}
                    className="min-h-9 underline underline-offset-4"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Group>

      <Group title="How to reach you">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="s-name" label="Your name" required error={errors.sellerName}>
            {(p) => <Input {...p} name="sellerName" autoComplete="name" invalid={!!errors.sellerName} />}
          </Field>
          <Field id="s-phone" label="Mobile number" required error={errors.sellerPhone}>
            {(p) => (
              <Input {...p} name="sellerPhone" type="tel" placeholder="0300 1234567" autoComplete="tel" invalid={!!errors.sellerPhone} />
            )}
          </Field>
          <Field id="s-email" label="Email (optional)" error={errors.sellerEmail}>
            {(p) => <Input {...p} name="sellerEmail" type="email" autoComplete="email" invalid={!!errors.sellerEmail} />}
          </Field>
          <Field id="s-contact" label="Best way to contact you">
            {(p) => (
              <Select {...p} name="preferredContact" defaultValue="WHATSAPP">
                <option value="WHATSAPP">WhatsApp</option>
                <option value="PHONE">Phone call</option>
                <option value="EMAIL">Email</option>
              </Select>
            )}
          </Field>
        </div>

        {message && <p role="alert" className="font-medium text-danger-500">{message}</p>}
        {step === 'uploading' && picked.length > 0 && (
          <div className="flex flex-col gap-2">
            <p role="status">Your details are saved. Sending your photos, please keep this page open.</p>
            <progress value={progress} max={1} aria-label="Upload progress" className="h-2 w-full accent-(--accent)" />
          </div>
        )}
        <div className="flex flex-col items-start gap-3">
          <Button type="submit" size="lg" aria-busy={busy} disabled={busy}>
            {step === 'saving' ? 'Saving' : step === 'uploading' ? 'Sending photos' : 'Send for review'}
          </Button>
          <p className="text-sm text-text-muted">
            Nothing is published until we have reviewed it.
          </p>
        </div>
      </Group>
    </form>
  );
}
