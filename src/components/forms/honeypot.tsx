/** Hidden from people, filled in by bots. The server rejects it when not empty. */
export function Honeypot({ id }: { id: string }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px]">
      <label htmlFor={id}>Website</label>
      <input id={id} name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}

/** Takes the visitor to the first thing that needs fixing. */
export function focusFirstError(form: HTMLFormElement) {
  // After React has painted the errors.
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
