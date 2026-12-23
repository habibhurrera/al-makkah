'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { focusFirstError, Honeypot } from '@/components/forms/honeypot';
import type { InquiryKind } from '@/generated/prisma';
import { cn } from '@/lib/cn';

type FieldErrors = Record<string, string>;

/** Today in Hyderabad, as a date input wants it. */
const today = () => new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export function InquiryForm({
  propertyId,
  kind = 'CONTACT',
  showKindSelect = false,
  defaultMessage = '',
}: {
  /** With a property, the form also offers a viewing. */
  propertyId?: string;
  kind?: InquiryKind;
  showKindSelect?: boolean;
  defaultMessage?: string;
}) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [wantsViewing, setWantsViewing] = useState(false);

  // onSubmit rather than a form action: React empties the fields after an
  // action, and someone whose phone number was mistyped would have to write
  // the whole message again.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState('sending');
    setErrors({});
    setMessage(null);

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries())),
      });
      const body = await response.json();
      if (response.ok) {
        setState('sent');
        return;
      }
      setErrors(body.fieldErrors ?? {});
      setMessage(body.message ?? 'Something went wrong. Please try again.');
      setState('error');
      focusFirstError(form);
    } catch {
      setMessage('Could not reach us. Check your connection and try again.');
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div role="status" className="flex flex-col items-start gap-2">
        <p className="font-display text-xl">{wantsViewing ? 'Viewing requested' : 'Message sent'}</p>
        <p className="text-text-muted">
          {wantsViewing
            ? 'We will contact you to agree the time. Please wait for that before travelling.'
            : 'We will contact you on the number you gave.'}
        </p>
        <button
          type="button"
          onClick={() => setState('idle')}
          className="min-h-11 text-sm font-semibold text-accent underline underline-offset-4"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {propertyId && <input type="hidden" name="propertyId" value={propertyId} />}
      {!showKindSelect && (
        <input type="hidden" name="kind" value={wantsViewing ? 'VIEWING' : kind} />
      )}
      <Honeypot id="i-website" />

      {propertyId && (
        <fieldset className="grid grid-cols-2 rounded-md border border-border-strong p-0.5">
          <legend className="sr-only">What would you like to do?</legend>
          {[
            [false, 'Ask a question'],
            [true, 'Book a viewing'],
          ].map(([value, label]) => (
            <label
              key={String(label)}
              className={cn(
                'relative grid h-10 place-items-center rounded-sm text-sm font-semibold',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-900',
                wantsViewing === value ? 'bg-ink-900 text-white' : 'text-text-muted hover:text-text',
              )}
            >
              <input
                type="radio"
                name="viewing"
                checked={wantsViewing === value}
                onChange={() => setWantsViewing(value as boolean)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      {showKindSelect && (
        <Field id="i-kind" label="What is it about?">
          {(p) => (
            <Select {...p} name="kind" defaultValue={kind}>
              <option value="BUY">Buying a property</option>
              <option value="RENT">Renting a property</option>
              <option value="SELL">Selling or renting out my property</option>
              <option value="CONTACT">Something else</option>
            </Select>
          )}
        </Field>
      )}

      {wantsViewing && (
        <div className="grid grid-cols-2 gap-3">
          <Field id="i-date" label="Day" error={errors.visitDate}>
            {(p) => (
              <Input {...p} name="visitDate" type="date" min={today()} invalid={!!errors.visitDate} />
            )}
          </Field>
          <Field id="i-time" label="Time" error={errors.visitTime}>
            {(p) => (
              <Select {...p} name="visitTime" defaultValue="AFTERNOON">
                <option value="MORNING">Morning</option>
                <option value="AFTERNOON">Afternoon</option>
                <option value="EVENING">Evening</option>
              </Select>
            )}
          </Field>
        </div>
      )}

      <Field id="i-name" label="Your name" required error={errors.name}>
        {(p) => <Input {...p} name="name" invalid={!!errors.name} autoComplete="name" />}
      </Field>

      <Field id="i-phone" label="Mobile number" required error={errors.phone}>
        {(p) => (
          <Input
            {...p}
            name="phone"
            type="tel"
            placeholder="0300 1234567"
            invalid={!!errors.phone}
            autoComplete="tel"
          />
        )}
      </Field>

      {!propertyId && (
        <Field id="i-email" label="Email (optional)" error={errors.email}>
          {(p) => (
            <Input {...p} name="email" type="email" invalid={!!errors.email} autoComplete="email" />
          )}
        </Field>
      )}

      <Field
        id="i-message"
        label={wantsViewing ? 'Anything we should know? (optional)' : 'Message'}
        error={errors.message}
      >
        {(p) => (
          <Textarea
            {...p}
            name="message"
            rows={propertyId ? 3 : 5}
            defaultValue={defaultMessage}
            invalid={!!errors.message}
          />
        )}
      </Field>

      {message && (
        <p role="alert" className="text-sm font-medium text-danger-500">
          {message}
        </p>
      )}

      <Button type="submit" aria-busy={state === 'sending'} disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending' : wantsViewing ? 'Request viewing' : 'Send message'}
      </Button>
    </form>
  );
}
