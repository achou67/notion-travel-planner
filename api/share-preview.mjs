import { readFile } from "node:fs/promises";
import { activeShareSignature } from "../server/share-state.mjs";
import { findTripRow, matchesSignature, sign, signaturePattern, slugPattern, toTrip } from "../server/trips.mjs";

import { tripCovers } from "../tripCovers.js";

const template = readFile(new URL("../share.html", import.meta.url), "utf8");
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow"
};

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function renderPreview(html, trip, cover) {
  const description = "每日行程、地圖與旅遊筆記。";
  const tags = [
    ["property", "og:type", "website"], ["property", "og:locale", "zh_TW"],
    ["property", "og:title", trip.title], ["property", "og:description", description],
    ["name", "twitter:title", trip.title], ["name", "twitter:description", description]
  ];
  if (cover) tags.push(
    ["property", "og:image", cover.image], ["property", "og:image:alt", cover.alt],
    ["property", "og:image:width", cover.width], ["property", "og:image:height", cover.height],
    ["name", "twitter:card", "summary_large_image"], ["name", "twitter:image", cover.image],
    ["name", "twitter:image:alt", cover.alt]
  );
  const meta = tags.map(([attr, key, value]) =>
    `  <meta ${attr}="${key}" content="${escapeHtml(value)}">`).join("\n");
  return html.replace("</head>", () => `${meta}\n</head>`);
}

export async function GET(request) {
  const html = await template;
  const params = new URL(request.url).searchParams;
  const id = params.get("trip") ?? "";
  const preview = params.get("preview") ?? "";
  if (slugPattern.test(id) && signaturePattern.test(preview)) {
    try {
      const row = await findTripRow(id);
      const signature = row && await activeShareSignature(row, id);
      if (signature && matchesSignature(preview, sign("share-preview-v1", signature))) {
        return new Response(renderPreview(html, toTrip(row), tripCovers.get(id)), { headers });
      }
    } catch {
      // Keep the share viewer available if generating its preview fails.
    }
  }
  return new Response(html, { headers });
}
