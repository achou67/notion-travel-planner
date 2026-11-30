import assert from "node:assert/strict";
import { test } from "node:test";
import { demoTrip, demoTrips } from "../demo.js";
import { getTripCoordinates } from "../tripCoordinates.js";
import { eventsForTrip, findTripRow, matchesSignature, sign, toTrip } from "../server/trips.mjs";
import { validDates } from "../tripView.js";

const title = plain_text => ({ title: [{ plain_text }] });
const rich = plain_text => ({ rich_text: [{ plain_text }] });
const row = {
  id: "fixture-trip", properties: {
    旅程名稱: title("測試旅程"), 旅程代號: rich("test-trip"), 地點: rich("示範地點"),
    旅程日期: { date: { start: "2040-08-10", end: "2040-08-11" } }, 時區: rich("UTC")
  }
};

test("demo contains dates and events, and is reserved from Notion", () => {
  assert.equal(demoTrips.length, 3);
  for (const trip of demoTrips) {
    assert.ok(validDates(trip.start, trip.end));
    assert.ok(trip.events.every(event => event.date >= trip.start && event.date <= trip.end));
    assert.equal(toTrip({ ...row, properties: { ...row.properties, 旅程代號: rich(trip.id) } }), null);
  }
  assert.match(demoTrip.albumUrl, /^https:\/\//);
  assert.match(demoTrip.expenseUrl, /^https:\/\//);
  assert.equal(toTrip({ ...row, properties: { ...row.properties, 時區: rich("Invalid/Zone") } }), null);
});

test("map coordinates are opt-in and bounded", () => {
  for (const event of demoTrip.events) {
    assert.ok(getTripCoordinates(event.url), `Missing map coordinates for ${event.id}`);
  }
  assert.deepEqual(getTripCoordinates("https://example.org/?q=40.5%2C-16.2"), [40.5, -16.2]);
  assert.equal(getTripCoordinates("https://example.org/?q=91,0"), null);
  assert.equal(getTripCoordinates("https://example.org/?q=somewhere"), null);
});

test("Notion fixtures honor data sources, relation, trip dates, and note links", async t => {
  t.mock.method(globalThis, "fetch", async (url, request) => {
    assert.equal(new URL(url).hostname, "api.notion.com");
    const { filter } = JSON.parse(request.body);
    if (filter.property === "旅程代號") {
      assert.equal(filter.rich_text.equals, "test-trip");
      return Response.json({ results: [row], has_more: false });
    }
    assert.equal(filter.relation.contains, row.id);
    const event = day => ({ id: "fixture-event", properties: {
      行程名稱: title("測試活動"), 日期: { date: { start: day } },
      備註: { rich_text: [{ plain_text: "時間表", href: "https://example.org/" }] }
    } });
    return Response.json({ results: [event("2040-08-10"), event("2040-08-12")], has_more: false });
  });
  process.env.TRAVEL_NOTION_TOKEN = "test-fixture";
  process.env.TRAVEL_TRIPS_SOURCE_ID = "0".repeat(32);
  process.env.TRAVEL_EVENTS_SOURCE_ID = "1".repeat(32);
  const trip = await findTripRow("test-trip");
  assert.equal(toTrip(trip).zone, "UTC");
  const events = await eventsForTrip(trip);
  assert.equal(events.length, 1);
  assert.equal(events[0].noteRuns[0].href, "https://example.org/");
});

test("signed links are scoped and reject changed signatures", () => {
  process.env.TRAVEL_SITE_SIGNING_KEY = "a".repeat(64);
  const token = sign("guest", "test-trip");
  assert.ok(matchesSignature(token, sign("guest", "test-trip")));
  assert.equal(matchesSignature(token, sign("preview", "test-trip")), false);
  assert.equal(matchesSignature(token, ""), false);
});
