import { StoredFile } from "../models";

/**
 * Read a stored object by key.
 */
export async function readStoredObject(key: string): Promise<Buffer | null> {
  const row = (await StoredFile.findOne({ key }).lean()) as unknown as {
    data: Buffer;
  } | null;
  return row ? row.data : null;
}

/**
 * The files route serves objects from the database, so there is no signed
 * redirect target to hand out.
 */
export async function redirectToSignedUrl(): Promise<Response | null> {
  return null;
}
