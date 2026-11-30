import { isOwner, siteOrigin } from "../server/owner.mjs";
import { activeShareSignature, setSharing, ShareConflictError } from "../server/share-state.mjs";
import { findTripRow, reply, sign, slugPattern } from "../server/trips.mjs";

async function manage(id, enabled) {
  if (typeof id !== "string" || !slugPattern.test(id)) {
    return reply({ error: "找不到這趟旅程。" }, 404);
  }
  try {
    const row = await findTripRow(id);
    if (!row) return reply({ error: "找不到這趟旅程。" }, 404);
    const signature = enabled === undefined
      ? await activeShareSignature(row, id) : await setSharing(row, id, enabled);
    const preview = signature ? sign("share-preview-v1", signature) : "";
    return reply({ shareLink: signature ? `/share/${id}/${preview}#${id}/${signature}` : "" });
  } catch (error) {
    if (error instanceof ShareConflictError) {
      return reply({ error: "設定已在另一個視窗更新，請重新開啟分享設定。" }, 409);
    }
    return reply({ error: "暫時無法存取分享設定，請稍後再試。" }, 502);
  }
}

export async function GET(request) {
  if (!await isOwner(request)) return reply({ error: "請先登入管理員帳號。" }, 401);
  return manage(new URL(request.url).searchParams.get("id"));
}

export async function POST(request) {
  if (!await isOwner(request)) return reply({ error: "請先登入管理員帳號。" }, 401);
  if (request.headers.get("origin") !== siteOrigin()) return reply({ error: "請從正式網站操作。" }, 403);
  let body;
  try { body = await request.json(); } catch { return reply({ error: "無法讀取設定。" }, 400); }
  if (typeof body?.enabled !== "boolean") return reply({ error: "無法讀取設定。" }, 400);
  return manage(body.id, body.enabled);
}
