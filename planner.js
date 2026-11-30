"use strict";
import { tripCovers } from "./tripCovers.js";
import { demoTrips, isDemoTripId } from "./demo.js";
import { readOfflineTrips, saveOfflineTrip, removeOfflineTrip } from "./offline.js";

import { checklistView, clearChecklistChecks, defaultPackingList, openChecklistEditor } from "./checklist.js";
import { createTripDay, escapeHtml, fullDateLabel, installPendingMenu, pageClass, pendingMenu,
  rangeLabel, scrollToTop, todayIn, tripHeader, tripPhotoCredits, tripTools, validDate, validDates, webUrl } from "./tripView.js";

let storageKey = "notion-travel-planner.v1";
const tabs = { day: "每日行程", pending: "待確認", packing: "行李", shopping: "購物" };
const categories = ["交通", "住宿", "滑雪", "餐飲", "景點", "其他"];
const states = ["規劃中", "已確認"];
const checkKeys = ["pending", "packing", "shopping"];
const view = document.querySelector("#trip-view");
const main = document.querySelector("#main");
const dialog = document.querySelector("#editor");
const form = document.querySelector("#editor-form");
const fileInput = document.querySelector("#backup-file");
const notice = document.querySelector("#notice");
let noticeTimer;
let localRecords = readLocalRecords();
let sharedTrips = [];
let catalogStatus = "loading";
let canManageTrips = false;
let showingDemo = false;
let usingOffline = false;
let offlineTrips = [];
const dayView = createTripDay(view);
installPendingMenu(view);

function validZone(zone) {
  if (typeof zone !== "string" || !zone) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function validateBackup(data) {
  const named = row => row && typeof row.id === "string" && /^[a-zA-Z0-9-]{1,100}$/.test(row.id) &&
    typeof row.title === "string" && row.title.trim().length > 0 && row.title.length <= 160;
  const list = (rows, check) => Array.isArray(rows) && rows.every(row => named(row) && check(row)) &&
    new Set(rows.map(row => row.id)).size === rows.length;
  return data?.version === 1 && list(data.trips, trip => typeof trip.place === "string" && trip.place.length <= 120 && validDates(trip.start, trip.end) &&
    (trip.expenseUrl === undefined || (typeof trip.expenseUrl === "string" && (!trip.expenseUrl || webUrl(trip.expenseUrl)))) &&
    validZone(trip.zone) && list(trip.events, event => validDate(event.date) &&
      event.date >= trip.start && event.date <= trip.end && typeof event.time === "string" &&
      (!event.time || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(event.time)) &&
      categories.includes(event.category) && states.includes(event.state) &&
      typeof event.note === "string" && event.note.length <= 5000 &&
      typeof event.url === "string" && (!event.url || webUrl(event.url))) &&
    checkKeys.every(key => (key === "packing" && trip[key] === undefined) ||
      list(trip[key], item => typeof item.done === "boolean")));
}

function readLocalRecords() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const data = JSON.parse(raw);
      if (validateBackup(data)) return data.trips;
      announce("無法讀取此瀏覽器的清單與舊備份。");
    }
  } catch {
    announce("無法讀取此瀏覽器的清單與舊備份。");
  }
  return [];
}

function persist(updated) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ version: 1, trips: updated }));
  } catch {
    announce("儲存失敗，請確認瀏覽器的儲存設定或可用空間。");
    return false;
  }
  localRecords = updated;
  return true;
}

function saveChecklist(trip, tab, items) {
  const existing = localRecords.find(record => record.id === trip.id);
  const { id, title, place, start, end, zone, pending, shopping } = trip;
  const record = { ...(existing ?? { id, title: title.slice(0, 160), place: place.slice(0, 120), start, end, zone,
    events: [], packing: trip.packing, pending, shopping }),
    [tab]: items };
  return persist(existing
    ? localRecords.map(item => item.id === id ? record : item)
    : [...localRecords, record]);
}

function announce(message) {
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 4500);
}

function link(id, tab = "day", date = "") {
  return "/trips/" + id + (tab === "day" && !date ? "" : "/" + tab + (date ? "/" + date : ""));
}

function allTrips() {
  if (catalogStatus !== "ready") return [];
  const trips = sharedTrips.map(trip => {
    const local = localRecords.find(item => item.id === trip.id);
    return { ...trip, pending: local?.pending ?? trip.pending ?? [],
      packing: local?.packing ?? trip.packing ?? defaultPackingList(), shopping: local?.shopping ?? trip.shopping ?? [] };
  });
  return trips.sort((a, b) => a.start.localeCompare(b.start));
}

function current() {
  const [, prefix, id, requestedTab, date] = location.pathname.split("/");
  if (!prefix) return { home: true };
  const trip = prefix === "trips" && allTrips().find(item => item.id === id);
  if (!trip) return { missing: true };
  const tab = Object.hasOwn(tabs, requestedTab) ? requestedTab : "day";
  const today = todayIn(trip.zone);
  const eventId = /^#trip-title-([a-z0-9-]+)$/i.exec(location.hash)?.[1];
  const linkedDate = eventId && trip.events.find(item => item.id === eventId)?.date;
  const selectedDate = linkedDate || (validDate(date) && date >= trip.start && date <= trip.end ? date :
    today >= trip.start && today <= trip.end ? today : trip.start);
  return { trip, tab, date: selectedDate };
}

function go(id, tab, date) {
  navigate(id ? link(id, tab, date) : "/");
}

function navigate(path) {
  if (location.pathname + location.hash !== path) history.pushState({}, "", path);
  render();
  jumpToLinkedEvent();
}

function tripCatalogue() {
  const trips = allTrips();
  const covers = [];
  const upcoming = [];
  const past = [];
  for (const item of trips) {
    const list = item.end < todayIn(item.zone) ? past : upcoming;
    list.push(item);
  }
  const card = item => {
    const cover = tripCovers.get(item.id);
    if (cover) covers.push({ title: item.title, cover });
    const photo = cover ? `<div class="trip-card-photo trip-cover--${item.id}" aria-hidden="true">
      <img src="${escapeHtml(cover.image)}" alt="" decoding="async"${item.end < todayIn(item.zone) ? ' loading="lazy"' : ""} referrerpolicy="no-referrer"></div>` : "";
    return `<a class="card trip-card${cover ? " trip-card--with-photo" : ""}" href="${link(item.id)}">
      ${photo}<div class="trip-card-copy">
        <strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.place)} · ${rangeLabel(item)}</span>
        <small>${showingDemo ? "示範旅程" : "Notion 行程"}</small>
      </div></a>`;
  };
  const cards = upcoming.map(card).join("");
  const archive = past.length ? `<details class="past-trips">
    <summary><span>過往旅程</span><span class="past-trip-count">${past.length} 趟</span></summary>
    <section class="trip-cards" aria-label="過往旅程清單">${past.map(card).join("")}</section>
  </details>` : "";
  const credits = covers.length ? `<details class="trip-card-credits"><summary>照片來源</summary><ul>
    ${covers.map(({ title, cover }) => `<li>${escapeHtml(title)} · <a href="${escapeHtml(cover.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cover.author)}</a> · <a href="${escapeHtml(cover.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cover.license)}</a></li>`).join("")}
  </ul></details>` : "";
  return `<section class="trip-cards" aria-label="旅程清單">${cards}</section>${archive}${credits}`;
}

function render() {
  document.querySelector("#local-backup").hidden = catalogStatus !== "ready";
  const { trip, tab, date, home, missing } = current();
  const offline = document.querySelector("#trip-offline");
  const saved = trip && offlineTrips.find(item => item.trip.id === trip.id);
  offline.hidden = !trip;
  offline.querySelector("[data-action='save-offline']").disabled = usingOffline;
  offline.querySelector("[data-action='clear-offline']").disabled = !saved;
  offline.querySelector("[data-offline-status]").textContent = usingOffline
    ? "目前顯示此裝置的離線版本。" : saved ? "這趟旅程已下載。" : "這趟旅程尚未下載。";
  dayView.detach();
  if (tab !== "day") dayView.reset();
  const signIn = catalogStatus === "signed-out";
  if (signIn) {
    document.title = "管理員登入｜旅程規劃";
    main.className = "page page--trips";
    document.body.dataset.view = "home";
    view.innerHTML = `<header class="hero"><div><p class="eyebrow">Travel Planner</p><h1>我的旅程</h1>
      <p class="subtitle">請使用已授權的 Google 帳號登入。旅伴也可直接開啟收到的單趟分享連結。</p></div>
      <div class="hero-actions"><a class="view-switch" href="/api/auth/signin">使用 Google 登入</a><a class="text-action" href="/?demo=1">查看示範</a></div></header>`;
    return;
  }
  if (home || missing) {
    main.className = "page page--trips";
    document.title = "我的旅程｜旅程規劃";
    document.body.dataset.view = "home";
    const status = {
      loading: "正在從 Notion 載入旅程…",
      failed: "目前無法從 Notion 載入旅程。請重新整理後再試。",
      ready: missing ? "找不到這趟旅程。" : ""
    }[catalogStatus];
    view.innerHTML = `<header class="hero"><div><p class="eyebrow">Travel Planner</p><h1>我的旅程</h1></div>
      ${catalogStatus === "ready" ? '<div class="hero-actions">' + (showingDemo
        ? '<a class="view-switch" href="/share#demo-coast">查看旅伴視角</a>'
        : usingOffline ? '' : '<a class="view-switch" href="/api/auth/signout">登出</a>') + '</div>' : ""}</header>
      ${status ? `<p class="state-card" role="status">${status}</p>` : ""}
      ${tripCatalogue()}`;
    return;
  }
  document.title = trip.title + "｜旅程規劃";
  document.body.dataset.view = tab;
  main.className = pageClass(tab);
  view.innerHTML = header(trip, tab, date) + (tab === "day" ? dayView.html(trip, date) + tripPhotoCredits(trip) : checklistView(trip[tab], tab, tabs[tab]));
  if (tab === "day") dayView.mount();
}

function header(trip, tab, date) {
  if (tab !== "day") {
    return tripHeader(trip, tab, tabs[tab], `<a class="view-switch" href="${link(trip.id, "day", date)}">回行程</a>`);
  }
  const tripOptions = allTrips().map(item =>
    `<option value="${item.id}" ${item.id === trip.id ? "selected" : ""}>${escapeHtml(item.title)}</option>`).join("");
  const eventsPending = trip.events.filter(item => item.state === "未預定")
    .sort((a, b) => a.date.localeCompare(b.date) ||
      (a.time || "99:99").localeCompare(b.time || "99:99") || (a.order ?? 9999) - (b.order ?? 9999))
    .map(item => `<a href="${link(trip.id, "day", item.date)}#trip-title-${item.id}">${fullDateLabel(item.date)} ${escapeHtml(item.title)}</a>`);
  const actions = tripTools({
    shopping: { href: link(trip.id, "shopping", date) },
    packing: { href: link(trip.id, "packing", date) },
    expenses: trip.expenseUrl ? { href: trip.expenseUrl, external: true } : null,
    albumUrl: trip.albumUrl,
    pending: pendingMenu([...eventsPending, ...trip.pending.filter(item => !item.done).map(item => escapeHtml(item.title))],
      `<a href="${link(trip.id, "pending", date)}">管理待確認</a>`)
  });
  const manager = `<div class="trip-switcher">
    <a class="text-action" href="${showingDemo ? "/?demo=1" : "/"}">所有旅程</a>
    <select data-trip-switch aria-label="切換旅程">${tripOptions}</select>
    ${canManageTrips && trip.notionUrl ? `<a class="text-action" href="${escapeHtml(trip.notionUrl)}" rel="noreferrer">在 Notion 編輯</a>` : ""}
    ${canManageTrips ? '<button class="text-action" data-action="share-trip">分享連結</button>' : ""}
  </div>`;
  return tripHeader(trip, tab, trip.title, actions, manager);
}

function useDemo() {
  showingDemo = true;
  storageKey = "notion-travel-planner.demo.v1";
  localRecords = readLocalRecords();
  sharedTrips = demoTrips;
  catalogStatus = "ready";
}

async function loadCatalog() {
  offlineTrips = readOfflineTrips();
  try {
    if (new URLSearchParams(location.search).get("demo") === "1" || currentDemoPath()) {
      useDemo();
      return;
    }
    const response = await fetch("/api/catalog", { signal: AbortSignal.timeout(20000) });
    if (response.status === 503 || response.status === 404) {
      useDemo();
      return;
    }
    if (response.status === 401) {
      catalogStatus = "signed-out";
      return;
    }
    if (!response.ok) throw new Error("無法讀取行程");
    const data = await response.json();
    if (!data.connected || !Array.isArray(data.trips)) throw new Error("未連上 Notion");
    canManageTrips = data.role === "owner";
    if (!canManageTrips) {
      storageKey = "notion-travel-planner.viewer.v1";
      localRecords = readLocalRecords();
    }
    sharedTrips = data.trips.filter(item => /^[a-z0-9-]+$/.test(item.id) && typeof item.title === "string" &&
      validDates(item.start, item.end) && validZone(item.zone) && Array.isArray(item.events))
      .map(trip => ({ ...trip, expenseUrl: webUrl(trip.expenseUrl) ? trip.expenseUrl : "",
        notionUrl: webUrl(trip.notionUrl) ? trip.notionUrl : "",
        events: trip.events.filter(item => validDate(item.date) && /^[a-z0-9-]+$/i.test(item.id) && typeof item.title === "string")
          .map(item => ({ ...item, category: categories.includes(item.category) ? item.category : "其他",
            url: webUrl(item.url) ? item.url : "" })) }));
    catalogStatus = "ready";
  } catch {
    if (!navigator.onLine && offlineTrips.length) {
      usingOffline = true;
      storageKey = "notion-travel-planner.offline-lists.v1";
      localRecords = readLocalRecords();
      sharedTrips = offlineTrips.map(item => item.trip);
      catalogStatus = "ready";
    } else {
      catalogStatus = "failed";
    }
  } finally {
    if (!dialog.open) render();
    jumpToLinkedEvent();
  }
}

function currentDemoPath() {
  return isDemoTripId(location.pathname.split("/")[2]);
}

async function manageOffline(trip, remove = false) {
  if (!trip) return;
  const button = document.querySelector(remove ? "[data-action=clear-offline]" : "[data-action=save-offline]");
  button.disabled = true;
  try {
    if (remove) {
      removeOfflineTrip(trip.id);
      if (usingOffline) sharedTrips = readOfflineTrips().map(item => item.trip);
    } else {
      await saveOfflineTrip(trip);
    }
    offlineTrips = readOfflineTrips();
    announce(remove ? "已清除離線行程。" : "離線版已儲存。");
    render();
  } catch {
    announce("無法更新離線行程。");
    render();
  }
}

function openShare(trip) {
  form.innerHTML = `<h2 id="editor-title">分享這趟旅程</h2>
    <p>拿到連結的人免登入即可查看這趟旅程及分帳連結。每位旅伴都可以在自己的瀏覽器編輯購物、行李和待確認清單。</p>
    <div id="share-controls"></div>
    <p id="share-status" role="status"></p>
    <div class="form-actions"><button type="button" class="view-switch" id="cancel">關閉</button></div>`;
  form.onsubmit = event => event.preventDefault();
  form.querySelector("#cancel").onclick = () => dialog.close();
  const controls = form.querySelector("#share-controls");
  const status = form.querySelector("#share-status");
  const isCurrent = () => dialog.open && controls.isConnected;

  async function copyLink(showManualHint) {
    const input = controls.querySelector("input");
    try {
      await navigator.clipboard.writeText(input.value);
      if (isCurrent()) status.textContent = "已複製分享連結。";
    } catch {
      if (!isCurrent()) return;
      input.focus();
      input.select();
      if (showManualHint) status.textContent = "連結已建立，你可以選取連結後自行複製。";
    }
  }

  function show(link) {
    controls.innerHTML = link
      ? `<label>旅伴連結<input readonly value="${escapeHtml(new URL(link, location.origin).href)}"></label>
        <button type="button" class="view-switch compact" data-copy-share>複製連結</button>
        <button type="button" class="text-action" data-change-share>收回連結</button>`
      : '<button type="button" class="view-switch" data-change-share>建立分享連結</button>';
    controls.querySelector("[data-change-share]").onclick = () => void request(!link);
    const copy = controls.querySelector("[data-copy-share]");
    if (copy) copy.onclick = () => void copyLink(false);
  }

  async function request(enabled) {
    controls.querySelectorAll("button").forEach(button => { button.disabled = true; });
    status.textContent = enabled === undefined ? "正在讀取分享設定…" : enabled ? "正在建立連結…" : "正在收回連結…";
    const read = enabled === undefined;
    try {
      const response = await fetch(read ? "/api/share-settings?" + new URLSearchParams({ id: trip.id }) : "/api/share-settings", read ? {} : {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: trip.id, enabled })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "暫時無法更新分享設定。");
      if (!isCurrent()) return;
      const link = data.shareLink;
      const sharePattern = new RegExp(`^/share(?:/${trip.id}/[a-f0-9]{64})?#${trip.id}/[a-f0-9]{64}$`);
      if (link !== "" && (typeof link !== "string" || !sharePattern.test(link))) {
        throw new Error("分享連結格式有誤。");
      }
      show(link);
      status.textContent = read ? "" : enabled ? "已建立分享連結。" : "已收回，原連結已失效。";
      if (enabled && link) await copyLink(true);
    } catch (error) {
      if (!isCurrent()) return;
      status.textContent = error.message || "暫時無法存取分享設定。";
      controls.innerHTML = '<button type="button" class="view-switch compact">重新讀取設定</button>';
      controls.querySelector("button").onclick = () => void request();
    }
  }
  dialog.showModal();
  void request();
}

function jumpToLinkedEvent() {
  const id = location.hash.match(/^#trip-title-([a-zA-Z0-9-]+)$/)?.[1];
  const { trip, tab, date } = current();
  if (id && tab === "day" && trip?.events.some(item => item.id === id && item.date === date)) dayView.open(id, true);
}

function editItem(trip, tab, item) {
  openChecklistEditor(dialog, item, update => {
    if (!saveChecklist(trip, tab, update(trip[tab]))) return false;
    render();
    return true;
  }, tab);
}

function exportBackup() {
  const anchor = document.createElement("a");
  const payload = new Blob([JSON.stringify({ version: 1, trips: localRecords }, null, 2)], { type: "application/json" });
  anchor.href = URL.createObjectURL(payload);
  anchor.download = "travel-planner-backup.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1500);
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  let data;
  try {
    if (file.size > 10_000_000) throw new Error("Oversized backup");
    data = JSON.parse(await file.text());
    if (!validateBackup(data)) throw new Error("Invalid backup");
  } catch {
    announce("無法匯入。請選擇有效的旅程備份 JSON 檔。");
    return;
  }
  if (confirm("要匯入備份並取代此瀏覽器的清單與舊備份資料嗎？") && persist(data.trips)) {
    render();
    announce("已匯入備份");
  }
});

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) {
    const anchor = event.target.closest("a[href]");
    if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
      anchor.origin === location.origin && (anchor.pathname === "/" || anchor.pathname.startsWith("/trips/"))) {
      event.preventDefault();
      navigate(anchor.pathname + anchor.search + anchor.hash);
    }
    return;
  }
  const { trip, tab } = current();
  const id = button.dataset.id;
  switch (button.dataset.action) {
    case "share-trip": openShare(trip); break;
    case "choose-date": go(trip.id, "day", button.dataset.date); break;
    case "jump-event":
      event.preventDefault();
      dayView.open(id, true);
      break;
    case "toggle-event": dayView.open(id, false); break;
    case "reset-packing":
      if (tab === "packing" && saveChecklist(trip, tab, clearChecklistChecks(trip[tab]))) {
        render();
        view.querySelector("[data-action='new-item']")?.focus();
        announce("已清除所有打包勾選。");
      }
      break;
    case "new-item": editItem(trip, tab); break;
    case "edit-item": editItem(trip, tab, trip[tab].find(item => item.id === id)); break;
    case "export": exportBackup(); break;
    case "import": fileInput.click(); break;
    case "save-offline": void manageOffline(trip); break;
    case "clear-offline": void manageOffline(trip, true); break;
    case "top": scrollToTop(view); break;
  }
});

view.addEventListener("change", event => {
  if (event.target.matches("[data-trip-switch]")) {
    go(event.target.value, "day");
    return;
  }
  const input = event.target.closest("[data-item]");
  if (!input) return;
  const { trip, tab } = current();
  const rows = trip[tab].map(item => item.id === input.dataset.item ? { ...item, done: input.checked } : item);
  const saved = saveChecklist(trip, tab, rows);
  render();
  if (saved) [...view.querySelectorAll("[data-item]")].find(row => row.dataset.item === input.dataset.item)?.focus();
});

addEventListener("hashchange", render);
addEventListener("popstate", () => {
  render();
  jumpToLinkedEvent();
});
render();
void loadCatalog();
