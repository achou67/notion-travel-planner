import { getTripCoordinates } from "./tripCoordinates.js";
import { tripCovers } from "./tripCovers.js";

const dayMs = 86400000;

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function dateMs(date) {
  return Date.parse(date + "T00:00:00Z");
}

export function validDate(date) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(dateMs(date)) && new Date(dateMs(date)).toISOString().slice(0, 10) === date;
}

export function webUrl(url) {
  try {
    return ["https:", "http:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

export function validDates(start, end) {
  return validDate(start) && validDate(end) && start <= end && (dateMs(end) - dateMs(start)) / dayMs < 366;
}

function dateRange(trip) {
  const days = [];
  const end = dateMs(trip.end);
  for (let date = dateMs(trip.start); date <= end; date += dayMs) days.push(new Date(date).toISOString().slice(0, 10));
  return days;
}

export function todayIn(zone) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type).value).join("-");
}

function dateLabel(date) {
  return Number(date.slice(5, 7)) + "/" + Number(date.slice(8));
}

function weekday(date) {
  return "週" + "日一二三四五六"[new Date(dateMs(date)).getUTCDay()];
}

export function fullDateLabel(date) {
  return dateLabel(date) + "（" + weekday(date) + "）";
}

export function rangeLabel(trip) {
  return trip.start.replaceAll("-", "/") + " – " +
    (trip.start.slice(0, 4) === trip.end.slice(0, 4) ? dateLabel(trip.end) : trip.end.replaceAll("-", "/"));
}

export function tripHeader(trip, tab, title, actions, extra = "") {
  const subtitle = tab === "day"
    ? [trip.place, rangeLabel(trip), trip.zone].filter(Boolean).join(" · ")
    : trip.title;
  const cover = tab === "day" ? tripCovers.get(trip.id) : undefined;
  const theme = cover ? ` trip-cover trip-cover--${trip.id}` : "";
  const coverStyle = cover ? ` style="--trip-cover-image: url(&quot;${escapeHtml(cover.image)}&quot;)"` : "";
  return `<header class="hero ${tab === "shopping" ? "shopping-hero" : tab === "packing" ? "packing-hero" : ""}${theme}"${coverStyle}>
    <div class="hero-copy"><p class="eyebrow">Travel Planner</p>
      <h1 tabindex="-1">${escapeHtml(title)}</h1><p class="subtitle">${escapeHtml(subtitle)}</p>${extra}
    </div><div class="hero-actions" aria-label="旅程工具">${actions}</div></header>`;
}

export function tripPhotoCredits(trip) {
  const cover = tripCovers.get(trip.id);
  if (!cover) return "";
  return `<details class="trip-card-credits"><summary>照片來源</summary>
    <p><a href="${escapeHtml(cover.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cover.author)}</a> · <a href="${escapeHtml(cover.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cover.license)}</a></p>
  </details>`;
}

export function tripTools({ shopping, packing, expenses, albumUrl, pending }) {
  return `${tool("🛍️", "購物", shopping)}
    ${tool("🧳", "行李", packing)}
    ${expenses ? tool("💰", "分帳", expenses) : ""}
    ${webUrl(albumUrl) ? tool("📷", "相簿", { href: albumUrl, external: true }) : ""}
    ${pending}`;
}

function tool(icon, label, { href, section, external }) {
  const content = `<span class="trip-tool-icon" aria-hidden="true">${icon}</span> <span>${label}</span>`;
  return href ? `<a class="view-switch" href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${content}</a>`
    : `<button type="button" class="view-switch" data-section="${section}">${content}</button>`;
}

export function pendingMenu(items, action = "") {
  return `<details class="pending-menu"><summary class="view-switch" aria-label="待確認 ${items.length} 項"><span class="pending-label">待確認</span><span class="pending-count" aria-hidden="true">${items.length}</span></summary>
    <div class="pending-panel">
      ${items.length ? `<ul>${items.map(content => `<li>${content}</li>`).join("")}</ul>` : "<p>目前沒有待確認事項。</p>"}
      ${action}
    </div></details>`;
}

export function pageClass(tab) {
  return "page " + (tab === "packing" || tab === "pending" ? "page--packing" : "page--" + (tab === "day" ? "trips" : tab));
}

export function installPendingMenu(view) {
  document.addEventListener("click", event => {
    const pending = view.querySelector(".pending-menu[open]");
    if (pending && !pending.contains(event.target)) pending.open = false;
  });
  view.addEventListener("keydown", event => {
    const pending = view.querySelector(".pending-menu[open]");
    if (event.key === "Escape" && pending) {
      pending.open = false;
      pending.querySelector("summary").focus();
    }
  });
}

export function scrollToTop(view) {
  view.querySelector("h1")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: scrollBehavior() });
}

function scrollBehavior() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
}

function eventList(trip, date) {
  return trip.events.filter(item => item.date === date)
    .sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) ||
      (a.time || "99:99").localeCompare(b.time || "99:99"));
}

function dailyView(trip, date, events, selection) {
  const counts = new Map();
  for (const item of trip.events) counts.set(item.date, (counts.get(item.date) ?? 0) + 1);
  return `<nav class="date-tabs" aria-label="行程日期">${dateRange(trip).map(day => `
    <button type="button" data-action="choose-date" data-date="${day}"
      ${day === date ? 'class="active" aria-current="date"' : ""}>
      <span>${fullDateLabel(day)}</span><small>${counts.get(day) ?? 0} 項</small>
    </button>`).join("")}</nav>
    ${events.length ? overview(events) : ""}
    <section class="content" id="event-content">${eventContent(events, date, trip.source, selection)}</section>`;
}

function overview(events) {
  const entries = events.map(item => ({ item, coordinates: getTripCoordinates(item.url) }));
  const mapped = entries.some(entry => entry.coordinates);
  return `<section class="day-overview" aria-labelledby="day-overview-title">
    <h2 id="day-overview-title">今日行程大綱</h2>
    <div class="day-overview-grid${mapped ? "" : " day-overview-grid--outline"}">
      <ol class="day-outline" tabindex="0" aria-label="今日行程順序">${entries.map(({ item, coordinates }, index) => `
        <li><span class="day-stop-number${coordinates ? " day-stop-number--mapped" : ""}">${index + 1}</span>
          <a href="#trip-title-${item.id}" data-action="jump-event" data-id="${item.id}">
            ${item.time ? `<small>${escapeHtml(item.time)}</small>` : ""}${escapeHtml(item.title)}
          </a></li>`).join("")}</ol>
      ${mapped ? '<div class="day-map" id="day-map" role="region" aria-label="當日地圖"></div>' : ""}
    </div></section>`;
}

function eventContent(events, date, source, { selectedItem, mobile, getNotes }) {
  const selected = events.find(item => item.id === selectedItem);
  return `<div class="list">
    <div class="list-heading"><h2>${fullDateLabel(date)} 行程</h2></div>
    ${events.length ? events.map(item => `
      <article class="card${selected === item ? " selected" : ""}" id="trip-card-${item.id}">
        <div class="card-summary"><div class="card-main">
          <div class="card-title" id="trip-title-${item.id}">${escapeHtml(item.title)}</div>
          <div class="card-meta">${metadata(item)}</div></div>
          <button type="button" class="card-toggle" aria-labelledby="trip-title-${item.id}" aria-expanded="${selected === item}"
            aria-controls="${mobile ? "trip-note-" + item.id : "trip-detail"}" data-action="toggle-event" data-id="${item.id}">
            <span class="card-arrow" aria-hidden="true">${mobile ? "⌄" : "›"}</span></button>
        </div>
        ${mobile ? `<section class="trip-notes" id="trip-note-${item.id}" aria-labelledby="trip-title-${item.id}" ${selected === item ? "" : "hidden"}>
          ${selected === item ? noteContent(item, source, getNotes(item.id)) : ""}
        </section>` : ""}
      </article>`).join("") : '<div class="state-card">這天還沒有行程。</div>'}
    </div>${mobile ? "" : `<aside class="detail" id="trip-detail">
      ${selected ? `<div class="detail-header">
        <p class="detail-date">${fullDateLabel(date)}</p><h2>${escapeHtml(selected.title)}</h2>
        <div class="detail-meta">${metadata(selected)}</div>
      </div>${noteContent(selected, source, getNotes(selected.id))}` : '<div class="empty-detail"><div><div class="empty-emoji">🗺️</div><p>點選左側的行程項目查看筆記</p></div></div>'}
    </aside>`}`;
}

function metadata(item) {
  const tag = item.tag ?? (["交通", "住宿"].includes(item.category) ? "交通&住宿" : item.category === "餐飲" ? "食物" : item.category);
  const tagStyle = tag === "食物" ? "background:#fce4ec;color:#9d174d"
    : tag === "景點" ? "background:#dbeafe;color:#1e40af" : "";
  const ticket = item.ticket ?? item.state;
  const tone = { "已預定": "reserved", "已確認": "reserved", "未預定": "not-reserved", "現場排隊": "walk-in" };
  return `${item.time ? `<span class="reservation-time">🕒 ${escapeHtml(item.time)}</span>` : ""}
    ${webUrl(item.url) ? `<a class="tag" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
      aria-label="地圖／連結" style="background:#dcfce7;color:#166534;text-decoration:none">🗺️ 地圖</a>` : ""}
    ${tag ? `<span class="tag" style="${tagStyle}">${escapeHtml(tag)}</span>` : ""}
    ${ticket && ticket.trim() !== "規劃中" ? `<span class="ticket-status ticket-status--${tone[ticket] ?? "unset"}">🎟️ ${escapeHtml(ticket)}</span>` : ""}`;
}

function noteText(text, runs) {
  if (Array.isArray(runs) && runs.length) return runs.map(run =>
    webUrl(run.href) ? `<a href="${escapeHtml(run.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(run.text)}</a>`
      : noteText(run.text ?? "")).join("");
  return text.split(/(https?:\/\/[^\s<>"'，。！？、；）]+)/g).map((part, index) =>
    index % 2 && webUrl(part) ? `<a href="${escapeHtml(part)}" target="_blank" rel="noopener noreferrer">${escapeHtml(part)}</a>` : escapeHtml(part)).join("");
}

function noteParagraph(text, runs) {
  return `<p class="paragraph" style="white-space:pre-wrap;overflow-wrap:anywhere">${noteText(text, runs)}</p>`;
}

function noteContent(item, source, blocks) {
  const body = (item.note ? noteParagraph(item.note, item.noteRuns) : "") + (blocks ?? []).map(block => {
    if (block.type === "numbered_list_item" || block.type === "bulleted_list_item") {
      const tag = block.type === "numbered_list_item" ? "ol" : "ul";
      const items = Array.isArray(block.items) ? block.items : [block];
      return `<${tag} class="paragraph">${items.filter(item => typeof item?.text === "string")
        .map(item => `<li>${noteText(item.text, item.runs)}</li>`).join("")}</${tag}>`;
    }
    if (typeof block.text === "string" && block.text) return noteParagraph(block.text, block.runs);
    if (block.type === "image" && webUrl(block.url)) {
      const url = escapeHtml(block.url);
      const caption = escapeHtml(block.caption ?? "");
      return `<figure class="image-block"><a href="${url}" target="_blank" rel="noopener noreferrer"><img class="content-image" src="${url}" alt="${caption}" loading="lazy"></a>${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
    }
    return "";
  }).join("");
  return body + (item.hasBlocks === true && !blocks ? '<p class="note" role="status">筆記載入中…</p>'
    : body ? "" : '<p class="note">這個項目目前沒有筆記內容</p>');
}

function mountMap(container, events) {
  const stops = events.map((item, index) => ({ item, index, coordinates: getTripCoordinates(item.url) }))
    .filter(stop => stop.coordinates);
  const leaflet = window.L;
  if (!leaflet) {
    container.innerHTML = `<div class="day-map-fallback day-map"><a href="${escapeHtml(stops[0].item.url)}" target="_blank" rel="noopener noreferrer">開啟地圖</a></div>`;
    return;
  }
  container.replaceChildren();
  const dayMap = leaflet.map(container, { scrollWheelZoom: false });
  leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(dayMap);
  const route = stops.filter(stop => !stop.item.title.includes("備案")).map(stop => stop.coordinates);
  if (route.length > 1) leaflet.polyline(route, { color: "#315d72", weight: 3, dashArray: "6 8" }).addTo(dayMap);
  const groups = new Map();
  for (const stop of stops) {
    const key = stop.coordinates.join(",");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(stop);
  }
  for (const group of groups.values()) {
    const numbers = group.map(stop => stop.index + 1).join("·");
    const popup = document.createElement("div");
    for (const stop of group) {
      const anchor = document.createElement("a");
      anchor.href = stop.item.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = (stop.index + 1) + ". " + stop.item.title;
      popup.append(anchor);
    }
    leaflet.marker(group[0].coordinates, {
      title: group.map(stop => stop.item.title).join("、"),
      icon: leaflet.divIcon({ className: "day-map-pin", html: numbers, iconSize: [Math.max(28, 13 + numbers.length * 8), 28] })
    }).addTo(dayMap).bindPopup(popup);
  }
  dayMap.fitBounds(stops.map(stop => stop.coordinates), { padding: [30, 30], maxZoom: 15 });
  return dayMap;
}

export function createTripDay(view, { getNotes = () => {}, loadNote = () => {} } = {}) {
  const compact = matchMedia("(max-width: 760px)");
  let trip;
  let date;
  let events = [];
  let selectedItem = "";
  let map;
  const selection = () => ({ selectedItem, mobile: compact.matches, getNotes });

  function refresh() {
    const content = view.querySelector("#event-content");
    if (content) content.innerHTML = eventContent(events, date, trip.source, selection());
  }

  function showMap() {
    const container = view.querySelector("#day-map");
    if (container && !map) map = mountMap(container, events);
  }

  compact.addEventListener("change", refresh);
  document.querySelector("#leaflet-script").addEventListener("load", showMap);

  return {
    html(nextTrip, nextDate) {
      if (trip?.id !== nextTrip.id || date !== nextDate) selectedItem = "";
      trip = nextTrip;
      date = nextDate;
      events = eventList(trip, date);
      return dailyView(trip, date, events, selection());
    },
    detach() {
      map?.remove();
      map = undefined;
    },
    reset() {
      selectedItem = "";
      trip = undefined;
    },
    mount() {
      const currentDay = view.querySelector('[aria-current="date"]');
      if (currentDay) {
        const bar = currentDay.parentElement;
        const bounds = currentDay.getBoundingClientRect();
        bar.scrollLeft += bounds.left - bar.getBoundingClientRect().left + (bounds.width - bar.clientWidth) / 2;
      }
      showMap();
    },
    open(id, jump) {
      const item = events.find(event => event.id === id);
      if (!trip || !item) return;
      selectedItem = !jump && compact.matches && selectedItem === id ? "" : id;
      refresh();
      if (item.hasBlocks === true && selectedItem && !getNotes(id)) loadNote(item);
      const card = document.getElementById("trip-card-" + id);
      card?.querySelector(".card-toggle")?.focus({ preventScroll: true });
      if (jump) card?.scrollIntoView({ block: "start", behavior: scrollBehavior() });
    },
    refreshNote(id) {
      if (selectedItem === id) refresh();
    }
  };
}
