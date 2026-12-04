import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";

// Report files are encrypted with AES-256-GCM before they touch disk.
// Layout on disk: [12-byte IV][16-byte auth tag][ciphertext]

function key() {
  const k = Buffer.from(process.env.FILE_ENCRYPTION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("FILE_ENCRYPTION_KEY must be 32 bytes, base64");
  return k;
}

function dir() {
  return path.resolve(process.env.STORAGE_DIR ?? "./storage");
}

function resolveKey(fileKey: string) {
  if (!/^[0-9a-f-]{36}$/.test(fileKey)) throw new Error("bad file key");
  return path.join(dir(), fileKey);
}

export async function saveFile(data: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(data), cipher.final()]);
  const fileKey = randomUUID();
  await mkdir(dir(), { recursive: true });
  await writeFile(resolveKey(fileKey), Buffer.concat([iv, cipher.getAuthTag(), enc]), { mode: 0o600 });
  return { fileKey, sha256: createHash("sha256").update(data).digest("hex") };
}

export async function loadFile(fileKey: string) {
  const buf = await readFile(resolveKey(fileKey));
  const decipher = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]);
}

export async function removeFile(fileKey: string) {
  await rm(resolveKey(fileKey), { force: true });
}
