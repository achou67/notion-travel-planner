import { demoTrip } from "./demo.js";
import { checklistView, clearChecklistChecks, defaultPackingList, openChecklistEditor } from "./checklist.js";
import { createTripDay, escapeHtml, fullDateLabel, installPendingMenu, pageClass, pendingMenu, scrollToTop,
  todayIn, tripHeader, tripPhotoCredits, tripTools, validDates, webUrl } from "./tripView.js";

const dialog = document.querySelector("#editor");
const notice = document.querySelector("#notice");
const container = document.querySelector("#shared-trip");
const main = document.querySelector("#main");
const backToTop = document.querySelector("#back-to-top");
const dayView = createTripDay(container);
const sharePathTrip = location.pathname.match(/^\/share\/([a-z0-9-]+)\/[a-f0-9]{64}$/)?.[1];
const match = location.hash.match(/^#([a-z0-9][a-z0-9-]{1,80})\/([a-f0-9]{64})$/);
const sections = { shopping: "購物", packing: "行李", expenses: "分帳", pending: "待確認" };

installPendingMenu(container);
backToTop.addEventListener("click", () => scrollToTop(container));

function checklistKey(trip, section) {
  return `notion-travel-planner.guest.${trip.id}.${section}.v1`;
}

function readChecklist(trip, section) {
  try {
    const stored = localStorage.getItem(checklistKey(trip, section));
    if (stored === null) return section === "packing" ? defaultPackingList() : [];
    const rows = JSON.parse(stored);
    if (Array.isArray(rows) && rows.every(row => typeof row?.id === "string" &&
      typeof row.title === "string" && typeof row.done === "boolean")) return rows;
  } catch {
    // Keep the stored list intact if the browser cannot read it.
  }
  return null;
}

function updateChecklist(trip, section, update) {
  const rows = readChecklist(trip, section);
  try {
    if (rows === null) return false;
    localStorage.setItem(checklistKey(trip, section), JSON.stringify(update(rows)));
    return true;
  } catch {
    return false;
  }
}

function sharedSection(trip, section) {
  if (section === "expenses") {
    return '<p class="state-card">這趟旅程目前沒有設定分帳連結。</p>';
  }
  const rows = readChecklist(trip, section);
  if (rows === null) return '<p class="state-card">無法讀取個人清單，請確認瀏覽器的儲存設定。</p>';
  return '<p class="note">個人清單會保存在目前的瀏覽器。</p>' + checklistView(rows, section, sections[section]);
}

function wireChecklist(trip, day, section) {
  const list = container.querySelector(".list");
  const renderSection = () => render(trip, day, section);
  list.onclick = event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    if (button.dataset.action === "reset-packing" && section === "packing") {
      if (updateChecklist(trip, section, clearChecklistChecks)) {
        renderSection();
        container.querySelector("[data-action='new-item']")?.focus();
        notice.textContent = "已清除所有打包勾選。";
      } else {
        notice.textContent = "無法儲存清單，請確認瀏覽器的儲存設定。";
      }
      return;
    }
    const item = readChecklist(trip, section)?.find(row => row.id === button.dataset.id);
    if (button.dataset.action === "edit-item" && !item) return;
    openChecklistEditor(dialog, item, update => {
      if (!updateChecklist(trip, section, update)) return "無法儲存清單，請確認瀏覽器的儲存設定。";
      renderSection();
      return true;
    });
  };
  list.onchange = event => {
    const input = event.target.closest("[data-item]");
    if (!input) return;
    const saved = updateChecklist(trip, section, rows => rows.map(row =>
      row.id === input.dataset.item ? { ...row, done: input.checked } : row));
    if (!saved) {
      input.checked = !input.checked;
      notice.textContent = "無法儲存清單，請確認瀏覽器的儲存設定。";
      return;
    }
    renderSection();
    [...container.querySelectorAll("[data-item]")].find(row => row.dataset.item === input.dataset.item)?.focus();
  };
}

function render(trip, day, section = "day") {
  dayView.detach();
  main.className = pageClass(section);
  document.body.dataset.view = section;
  notice.textContent = "";
  if (section === "day") {
    const localPending = readChecklist(trip, "pending") ?? [];
    const pending = [...trip.events].filter(item => item.state === "未預定")
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "99:99").localeCompare(b.time || "99:99") ||
        (a.order ?? 9999) - (b.order ?? 9999))
      .map(item => `<button type="button" class="text-action" data-action="jump-pending-event" data-date="${escapeHtml(item.date)}" data-id="${escapeHtml(item.id)}">${fullDateLabel(item.date)} · ${escapeHtml(item.title)}</button>`);
    pending.push(...localPending.filter(item => !item.done).map(item => escapeHtml(item.title)));
    const actions = tripTools({
      shopping: { section: "shopping" },
      packing: { section: "packing" },
      expenses: webUrl(trip.expenseUrl) ? { href: trip.expenseUrl, external: true } : null,
      pending: pendingMenu(pending, '<button type="button" class="text-action" data-section="pending">管理待確認</button>')
    });
    container.innerHTML = tripHeader(trip, section, trip.title, actions) + dayView.html(trip, day) + tripPhotoCredits(trip);
    dayView.mount();
  } else {
    dayView.reset();
    const back = '<button type="button" class="view-switch" data-section="day">回行程</button>';
    container.innerHTML = tripHeader(trip, section, sections[section], back) +
      `<div class="list">${sharedSection(trip, section)}</div>`;
    if (section !== "expenses") wireChecklist(trip, day, section);
  }

  container.onclick = event => {
    const tab = event.target.closest("[data-section]")?.dataset.section;
    if (tab) {
      render(trip, day, tab);
      container.querySelector("h1").focus();
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button || section !== "day") return;
    const { action, date, id } = button.dataset;
    if (action === "choose-date") {
      if (date !== day) {
        render(trip, date);
        container.querySelector("[aria-current=date]").focus({ preventScroll: true });
      }
    } else if (action === "jump-pending-event") {
      event.preventDefault();
      if (date !== day) render(trip, date);
      dayView.open(id, true);
    } else if (action === "jump-event" || action === "toggle-event") {
      event.preventDefault();
      dayView.open(id, action === "jump-event");
    }
  };
}

async function load() {
  if (location.hash === "#demo-coast") {
    render(demoTrip, demoTrip.start);
    document.title = demoTrip.title;
    backToTop.hidden = false;
    return;
  }
  if (!match || (sharePathTrip && sharePathTrip !== match[1])) {
    container.firstElementChild.textContent = "這個分享連結不完整。";
    return;
  }
  try {
    const response = await fetch("/api/share", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: match[1], signature: match[2] }), signal: AbortSignal.timeout(15000)
    });
    const result = await response.json();
    if (!response.ok) {
      container.firstElementChild.textContent = result.error || "暫時無法載入行程。";
      return;
    }
    const trip = result.trip;
    if (trip?.id !== match[1] || !validDates(trip.start, trip.end) || !Array.isArray(trip.events)) {
      throw new Error("Invalid shared trip");
    }
    const today = todayIn(trip.zone);
    document.title = trip.title + "｜分享行程";
    render(trip, today >= trip.start && today <= trip.end ? today : trip.start);
    backToTop.hidden = false;
  } catch {
    container.innerHTML = '<p class="state-card" role="status">暫時無法載入行程，請稍後再試。</p>';
  }
}

addEventListener("hashchange", () => location.reload());
void load();
