import { validDate, validDates } from "../tripView.js";
import { isDemoTripId } from "../demo.js";
import { createHmac, timingSafeEqual } from "node:crypto";

const tripsSource = () => process.env.TRAVEL_TRIPS_SOURCE_ID;
const eventsSource = () => process.env.TRAVEL_EVENTS_SOURCE_ID;

export const slugPattern = /^[a-z0-9][a-z0-9-]{1,80}$/;
export const signaturePattern = /^[a-f0-9]{64}$/;

export function reply(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}

function text(property) {
  return (property?.title ?? property?.rich_text ?? []).map(part => part.plain_text ?? "").join("");
}

export async function query(source, filter) {
  const token = process.env.TRAVEL_NOTION_TOKEN;
  if (!token || !/^[a-f0-9-]{32,36}$/i.test(source ?? "")) throw new Error("Notion connection missing");
  const records = [];
  let cursor;
  do {
    const response = await fetch(`https://api.notion.com/v1/data_sources/${source}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2025-09-03",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ filter, start_cursor: cursor, page_size: 100 }),
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error(`Notion returned ${response.status}`);
    const page = await response.json();
    records.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return records;
}

export function toTrip(row) {
  const fields = row.properties;
  const id = text(fields.旅程代號).trim();
  const title = text(fields.旅程名稱).trim();
  const dates = fields.旅程日期?.date;
  const start = dates?.start?.slice(0, 10);
  const end = (dates?.end ?? dates?.start)?.slice(0, 10);
  const zone = text(fields.時區) || "UTC";
  if (!title || isDemoTripId(id) || !slugPattern.test(id) || !validDates(start, end)) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { return null; }
  return {
    id, title, place: text(fields.地點), start, end, zone,
    albumUrl: fields.相簿連結?.url ?? ""
  };
}

function toEvent(row) {
  const fields = row.properties;
  return {
    id: row.id, title: text(fields.行程名稱), date: fields.日期?.date?.start?.slice(0, 10) ?? "",
    time: text(fields.時間), category: fields.分類?.select?.name ?? "其他",
    state: fields.狀態?.select?.name ?? "規劃中", order: fields.排序?.number ?? 9999,
    url: fields.地圖連結?.url ?? "", note: text(fields.備註),
    noteRuns: (fields.備註?.rich_text ?? []).map(part => ({ text: part.plain_text ?? "", href: part.href ?? null }))
  };
}

export function rowsForCatalogue() {
  return query(tripsSource());
}

export async function findTripRow(id) {
  const rows = await query(tripsSource(), { property: "旅程代號", rich_text: { equals: id } });
  return rows.length === 1 && toTrip(rows[0])?.id === id ? rows[0] : null;
}

export async function eventsForTrip(row) {
  const events = await query(eventsSource(), { property: "旅程", relation: { contains: row.id } });
  const trip = toTrip(row);
  return events.map(toEvent).filter(event => event.title && validDate(event.date) && event.date >= trip.start && event.date <= trip.end);
}

export function sign(scope, value) {
  const key = process.env.TRAVEL_SITE_SIGNING_KEY;
  if (!key || !signaturePattern.test(key)) throw new Error("Travel signing key missing");
  return createHmac("sha256", Buffer.from(key, "hex")).update(scope + "\0" + value).digest("hex");
}

export function matchesSignature(provided, expected) {
  return typeof provided === "string" && typeof expected === "string" &&
    signaturePattern.test(provided) && signaturePattern.test(expected) &&
    timingSafeEqual(Buffer.from(provided, "hex"), Buffer.from(expected, "hex"));
}
