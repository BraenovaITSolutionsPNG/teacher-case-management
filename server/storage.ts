// Object storage for case files and avatars.
//
// Objects live in MongoDB (the `storedFiles` collection), so the object store
// is part of the database rather than a third-party bucket or a local disk.

import { randomBytes } from "node:crypto";
import { StoredFile } from "./models";

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

/**
 * Makes every write land on its own object.
 */
function appendHashSuffix(relKey: string): string {
  const hash = randomBytes(4).toString("hex");
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));
  const buffer =
    typeof data === "string"
      ? Buffer.from(data)
      : Buffer.from(data as Uint8Array);
  await StoredFile.findOneAndUpdate(
    { key },
    { data: buffer, contentType },
    { upsert: true }
  );
  return { key, url: `/files/${key}` };
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  return { key, url: `/files/${key}` };
}

export async function storageGetSignedUrl(relKey: string): Promise<string> {
  const key = normalizeKey(relKey);
  // Files are served from /files/{key} by the route, so the served path is
  // the answer.
  return `/files/${key}`;
}

export async function storageDelete(relKey: string): Promise<boolean> {
  const result = await StoredFile.deleteOne({ key: normalizeKey(relKey) });
  return (result as unknown as { deletedCount: number }).deletedCount > 0;
}
