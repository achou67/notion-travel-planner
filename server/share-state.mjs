import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { randomBytes } from "node:crypto";
import { sign, signaturePattern } from "./trips.mjs";

const pathname = row => `trips/${row.id}/share.json`;
const options = () => ({ access: "private", token: process.env.BLOB_READ_WRITE_TOKEN });

async function load(row) {
  const result = await get(pathname(row), { ...options(), useCache: false });
  if (!result) return null;
  if (result.statusCode !== 200 || !result.stream || !result.blob.etag) throw new Error("Share state unavailable");
  const { revision } = await new Response(result.stream).json();
  if (revision !== null && (typeof revision !== "string" || !signaturePattern.test(revision))) {
    throw new Error("Invalid share state");
  }
  return { revision, etag: result.blob.etag };
}

function signatureFor(row, id, state) {
  return state?.revision ? sign("guest-v2", JSON.stringify([row.id, id, state.revision])) : "";
}

export async function activeShareSignature(row, id) {
  return signatureFor(row, id, await load(row));
}

export async function setSharing(row, id, enabled) {
  const state = await load(row);
  const current = signatureFor(row, id, state);
  if (Boolean(current) === enabled) return current;
  const next = enabled ? {
    revision: randomBytes(32).toString("hex")
  } : { revision: null };
  try {
    await put(pathname(row), JSON.stringify(next), {
      ...options(), contentType: "application/json", addRandomSuffix: false,
      ...(state ? { allowOverwrite: true, ifMatch: state.etag } : { allowOverwrite: false })
    });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || !state) {
      const latest = await load(row);
      if (latest) {
        const signature = signatureFor(row, id, latest);
        if (Boolean(signature) === enabled) return signature;
        throw new ShareConflictError();
      }
    }
    throw error;
  }
  return signatureFor(row, id, next);
}

export class ShareConflictError extends Error {}
