import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

/**
 * Upload links. Each one is good for a single, server-chosen path in one
 * bucket and expires on its own, so handing it to a browser grants nothing
 * beyond putting that one file there.
 */
export async function signUploads(
  bucket: string,
  paths: string[],
): Promise<{ path: string; url: string | null }[]> {
  const storage = createSupabaseAdminClient().storage.from(bucket);
  return Promise.all(
    paths.map(async (path) => {
      const { data, error } = await storage.createSignedUploadUrl(path);
      return { path, url: error ? null : data.signedUrl };
    }),
  );
}

/** Of the given paths in one folder, the ones that are really in the bucket. */
export async function pathsThatArrived(
  bucket: string,
  folder: string,
  expected: string[],
): Promise<string[]> {
  const { data, error } = await createSupabaseAdminClient()
    .storage.from(bucket)
    .list(folder, { limit: 100 });
  if (error) throw error;
  const present = new Set(data.map((object) => `${folder}/${object.name}`));
  return expected.filter((path) => present.has(path));
}
