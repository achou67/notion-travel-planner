import { tripAccess, ownerConfigured } from "../server/owner.mjs";
import { eventsForTrip, reply, rowsForCatalogue, toTrip } from "../server/trips.mjs";

export async function GET(request) {
  if (!ownerConfigured()) return reply({ error: "管理員的 Google 登入尚未設定。" }, 503);
  const role = await tripAccess(request);
  if (!role) return reply({ error: "請先使用已授權的 Google 帳號登入。" }, 401);
  try {
    const rows = await rowsForCatalogue();
    const trips = [];
    const used = new Set();
    for (const row of rows) {
      const trip = toTrip(row);
      if (!trip || used.has(trip.id)) continue;
      used.add(trip.id);
      trips.push({
        ...trip,
        ...(role === "owner" ? { notionUrl: "https://app.notion.com/p/" + row.id.replaceAll("-", "") } : {}),
        expenseUrl: row.properties.分帳連結?.url ?? "", events: await eventsForTrip(row)
      });
    }
    return reply({ trips, role, connected: true });
  } catch {
    return reply({ error: "旅程資料暫時無法連線" }, 502);
  }
}
