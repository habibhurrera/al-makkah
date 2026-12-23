import 'server-only';

/**
 * Runs a database read that a public page can live without.
 *
 * A marketplace that shows a crash screen because the database blinked loses
 * the visitor. A page that says so, and offers another way to get in touch,
 * does not. The caller has to look at `ok`, so an outage can never be mistaken
 * for "there are no properties".
 */
export type Attempt<T> = { ok: true; data: T } | { ok: false };

export async function attempt<T>(
  label: string,
  read: () => Promise<T>,
): Promise<Attempt<T>> {
  try {
    return { ok: true, data: await read() };
  } catch (error) {
    console.error(`[${label}] read failed`, error);
    return { ok: false };
  }
}
