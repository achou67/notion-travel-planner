function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function uniqueId() {
  return globalThis.crypto?.randomUUID?.() ?? "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}

const packingGroups = [
  ["旅行證件", ["護照", "錢包（當地現金、信用卡）", "航班與交通票券", "住宿確認", "旅遊保險資料"]],
  ["隨身物品", ["雨傘", "太陽眼鏡", "帽子", "口罩", "面紙", "防曬外套", "頸枕"]],
  ["衣服與鞋子", ["上衣", "褲子/裙子", "內衣/內褲", "襪子", "睡衣", "外套", "壓縮袋", "拖鞋", "涼鞋（選帶）"]],
  ["保養品", ["防曬", "化妝品", "保養品", "止汗劑", "身體乳液", "梳子"]],
  ["盥洗用品", ["刮鬍刀", "包髮巾", "洗臉機", "電動牙刷", "牙膏", "卸妝油", "卸妝棉", "棉花棒", "洗面乳", "護髮乳", "毛巾", "洗衣精", "洗衣袋", "指甲剪", "修眉用品"]],
  ["電器與充電", ["吹風機", "離子夾", "手錶充電器", "手機充電器", "360 相機和充電器", "行動電源", "萬國插頭", "平板", "筋膜槍"]],
  ["藥品", ["止痛藥", "感冒藥", "腸胃藥", "過敏藥", "維他命、鈣鎂鋅", "肌酸、高蛋白", "酸痛貼布"]],
  ["行李配件", ["行李秤"]],
  ["雪具與雪衣", ["雪板", "雪鞋", "固定器", "雪板袋/餃子皮", "安全帽", "雪鏡", "滑雪手套", "護具", "雪襪", "內搭褲", "運動服/運動內衣", "羽絨背心", "雪衣", "雪褲", "護臉面罩"]],
];

export function defaultPackingList() {
  return packingGroups.flatMap(([group, titles], groupIndex) => titles.map((title, index) => ({
    id: `packing-${groupIndex + 1}-${index + 1}`, title, done: false, group
  })));
}

export function clearChecklistChecks(items) {
  return items.map(item => item.done ? { ...item, done: false } : item);
}

function checklistItems(items, shopping = false) {
  return `<ul class="checklist-items">${items.map(item => `<li class="packing-item">
      <label class="packing-item-label"><input type="checkbox" data-item="${escapeHtml(item.id)}" ${item.done ? "checked" : ""}><span>${escapeHtml(item.title)}</span></label>
      ${shopping ? shoppingDetails(item) : ""}
      <div class="packing-actions"><button class="text-action" data-action="edit-item" data-id="${escapeHtml(item.id)}" aria-label="編輯 ${escapeHtml(item.title)}">編輯</button></div>
      </li>`).join("")}</ul>`;
}

function shoppingDetails(item) {
  const details = [item.store, item.quantity == null ? "" : `數量 ${item.quantity}`,
    item.budget == null ? "" : `預算 ¥${item.budget.toLocaleString("ja-JP")}`, item.notes].filter(Boolean);
  return details.length ? `<small>${escapeHtml(details.join(" · "))}</small>` : "";
}

function packingSections(items) {
  const groups = new Map();
  for (const item of items) {
    const title = typeof item.group === "string" && item.group.trim() ? item.group : "其他項目";
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(item);
  }
  return [...groups].map(([title, rows]) =>
    `<section class="packing-group"><h2 class="packing-category">${escapeHtml(title)}</h2>${checklistItems(rows)}</section>`
  ).join("");
}

export function checklistView(items, tab, label) {
  const done = items.filter(item => item.done).length;
  const packing = tab === "packing";
  return `<section class="${tab === "shopping" ? "shopping-list" : ""}" aria-label="${label}清單">
    <div class="packing-progress"><p>已完成 ${done} / ${items.length}</p>
      <progress aria-label="完成進度" max="${items.length || 1}" value="${done}"></progress></div>
    <div class="packing-toolbar"><button class="view-switch compact" data-action="new-item">＋ 新增項目</button>
      ${packing ? `<button type="button" class="view-switch compact" data-action="reset-packing"${done ? "" : " disabled"}>清除勾選</button>` : ""}</div>
    ${items.length ? (packing ? packingSections(items) : `<div class="packing-group">${checklistItems(items, tab === "shopping")}</div>`) : '<p class="state-card">清單目前是空的。</p>'}
    </section>`;
}

function openEditor(dialog, form, title, fields, onSave, onDelete) {
  form.innerHTML = `<h2 id="editor-title">${title}</h2>${fields}
    <p class="error" id="form-error" role="alert" hidden></p><div class="form-actions">
    ${onDelete ? '<button type="button" class="view-switch danger" id="remove">刪除</button>' : ""}
    <button type="button" class="view-switch" id="cancel">取消</button><button class="view-switch primary" type="submit">儲存</button></div>`;
  form.querySelector("#cancel").onclick = () => dialog.close();
  if (onDelete) form.querySelector("#remove").onclick = () => {
    if (confirm("確定要刪除這筆資料？") && onDelete()) dialog.close();
  };
  form.onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    const error = form.querySelector("#form-error");
    const result = data.title ? onSave(data) : "請輸入名稱。";
    if (result === true) dialog.close();
    else {
      error.textContent = result || "儲存失敗。";
      error.hidden = false;
    }
  };
  dialog.showModal();
}

export function openChecklistEditor(dialog, item, update, tab) {
  const form = dialog.querySelector("form");
  const shopping = tab === "shopping";
  const extra = shopping ? `
    <label>店家<input name="store" maxlength="100" value="${escapeHtml(item?.store ?? "")}"></label>
    <label>數量<input name="quantity" type="number" min="1" max="999" value="${escapeHtml(item?.quantity ?? "")}"></label>
    <label>預算（日圓）<input name="budget" type="number" min="0" max="99999999" value="${escapeHtml(item?.budget ?? "")}"></label>
    <label>備註<textarea name="notes" maxlength="500">${escapeHtml(item?.notes ?? "")}</textarea></label>` : "";
  openEditor(dialog, form, item ? "編輯項目" : "新增項目",
    `<label>項目名稱<input name="title" maxlength="160" required value="${escapeHtml(item?.title ?? "")}"></label>${extra}`,
    ({ title, store, quantity, budget, notes }) => {
      const fields = shopping ? { title, store, quantity: quantity ? Number(quantity) : null,
        budget: budget ? Number(budget) : null, notes } : { title };
      if (item) return update(items => items.map(row => row.id === item.id ? { ...row, ...fields } : row));
      return update(items => [...items, { id: uniqueId(), ...fields, done: false }]);
    }, item && (() => update(items => items.filter(row => row.id !== item.id))));
}
