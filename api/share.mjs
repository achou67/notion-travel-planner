import { activeShareSignature } from "../server/share-state.mjs";
import { eventsForTrip, findTripRow, matchesSignature, reply, signaturePattern, slugPattern, toTrip } from "../server/trips.mjs";

const unavailable = () => reply({ error: "這個分享連結無效或已停用。" }, 404);

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return unavailable();
  }
  const { id, signature } = body ?? {};
  if (typeof id !== "string" || !slugPattern.test(id) ||
      typeof signature !== "string" || !signaturePattern.test(signature)) return unavailable();
  try {
    const row = await findTripRow(id);
    if (!row) return unavailable();
    const activeSignature = await activeShareSignature(row, id);
    if (!matchesSignature(signature, activeSignature)) return unavailable();
    const { albumUrl, ...trip } = toTrip(row);
    const events = await eventsForTrip(row);
    return reply({ trip: { ...trip, events, expenseUrl: row.properties.分帳連結?.url ?? "" } });
  } catch {
    return reply({ error: "目前無法讀取行程，請稍後再試。" }, 502);
  }
}
