// ==================== 应用入口（DOMContentLoaded 保护）====================
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  // 全局错误捕获
  window.addEventListener('error', (e) => {
    console.error('[Error]', e.message, '@', e.filename + ':' + e.lineno);
  });
  window.addEventListener('unhandledrejection', (e) => {
    console.error('[Unhandled Promise]', e.reason);
  });

  // ==================== 存储封装（替代 chrome.storage.local）====================
  const Storage = {
    async get(keys) {
      try {
        const data = await window.electronAPI.storageGet(keys);
        return data || {};
      } catch (e) {
        console.error('[Storage.get]', e.message);
        return Array.isArray(keys) ? {} : null;
      }
    },
    async set(data) {
      try {
        return await window.electronAPI.storageSet(data);
      } catch (e) {
        console.error('[Storage.set]', e.message);
        return false;
      }
    }
  };

// ==================== 全局工具函数 ====================
let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2000);
}

function getToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getWeekRange() {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: monday, end: sunday };
}

function getMonthRange() {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { start: firstDay, end: lastDay };
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateDisplay(dateStr) {
  const [y, m, d] = dateStr.split("-");
  return `${y}年${parseInt(m)}月${parseInt(d)}日`;
}

// ==================== 标题栏控制 ====================
document.getElementById("btnMinimize").addEventListener("click", () => window.electronAPI.minimizeWindow());
document.getElementById("btnMaximize").addEventListener("click", () => window.electronAPI.maximizeWindow());
document.getElementById("btnClose").addEventListener("click", () => window.electronAPI.closeWindow());

// ==================== 页面切换 ====================
let currentTab = "drink";

// 记录各模块启用状态
const moduleEnabled = { eat: true, drink: true, poop: true, pee: true };

function switchTab(tab) {
  currentTab = tab;

  ["eat", "drink", "poop", "pee"].forEach(t => {
    const navEl = document.getElementById(`nav${t.charAt(0).toUpperCase() + t.slice(1)}`);
    const pageEl = document.getElementById(`page${t.charAt(0).toUpperCase() + t.slice(1)}`);

    // 只对启用的模块操作
    if (!moduleEnabled[t]) {
      navEl.style.display = "none";
      pageEl.classList.remove("active");
      pageEl.style.display = "none";
      return;
    }

    navEl.style.display = "";
    navEl.classList.toggle("active", t === tab);
    // 使用 style 直接控制 display，避免 class 冲突
    if (t === tab) {
      pageEl.classList.add("active");
      pageEl.style.display = "";
    } else {
      pageEl.classList.remove("active");
      pageEl.style.display = "none";
    }
  });

  if (tab === "eat") initEatPage();
  if (tab === "drink") { updateDrinkUI(); updateDrinkStats(); }
  if (tab === "poop") { renderPoopCalendar(); updatePoopTodayStatus(); updatePoopStats(); }
  if (tab === "pee") { renderPeeCalendar(); updatePeeTodayStatus(); updatePeeStats(); }
}

// ==================== 吃 - 饮食记录 ====================
const mealInput = document.getElementById("mealInput");
const mealTypeSelect = document.getElementById("mealType");
const addMealBtn = document.getElementById("addMealBtn");
const mealRecordsList = document.getElementById("mealRecordsList");
const mealRecordsHeader = document.getElementById("mealRecordsHeader");
const mealToggle = document.getElementById("mealToggle");
const mealCount = document.getElementById("mealCount");

let isMealExpanded = true;

mealRecordsHeader.addEventListener("click", () => {
  isMealExpanded = !isMealExpanded;
  mealToggle.classList.toggle("collapsed", !isMealExpanded);
  mealRecordsList.classList.toggle("collapsed", !isMealExpanded);
});

async function updateMealRecords() {
  const today = getToday();
  const data = await Storage.get(["mealRecords"]);
  const records = data.mealRecords || {};
  const todayMeals = records[today] || [];

  mealCount.textContent = todayMeals.length;

  if (todayMeals.length === 0) {
    mealRecordsList.innerHTML = '<div class="record-empty" style="text-align:center;color:var(--muted);padding:12px;">暂无饮食记录</div>';
  } else {
    const typeLabel = { breakfast: "🌅 早餐", lunch: "☀️ 午餐", dinner: "🌙 晚餐", snack: "🍪 加餐" };
    mealRecordsList.innerHTML = todayMeals.map((meal, idx) => `
      <div class="meal-item" data-idx="${idx}">
        <span class="meal-type-tag ${meal.type}">${typeLabel[meal.type]}</span>
        <span class="meal-content meal-text">${meal.content}</span>
        <span class="meal-time meal-time-text">${meal.time}</span>
        <div class="record-actions">
          <button class="record-action-btn edit-btn" title="编辑">✏️</button>
          <button class="record-action-btn delete-btn" title="删除">🗑</button>
        </div>
      </div>
    `).join("");

    // 绑定饮食记录的编辑/删除事件
    mealRecordsList.querySelectorAll(".edit-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = btn.closest(".meal-item");
        if (item.classList.contains("editing")) return;
        const idx = parseInt(item.dataset.idx);
        const meal = todayMeals[idx];
        const textEl = item.querySelector(".meal-text");
        const timeEl = item.querySelector(".meal-time-text");
        const typeEl = item.querySelector(".meal-type-tag");
        item.classList.add("editing");

        // 保存原始值用于取消
        textEl.style.display = "none"; timeEl.style.display = "none";
        typeEl.style.display = "none"; btn.closest(".record-actions").style.display = "none";

        const contentInput = document.createElement("input");
        contentInput.className = "record-edit-input"; contentInput.value = meal.content;
        const timeInput = document.createElement("input");
        timeInput.className = "record-time-input"; timeInput.type = "time"; timeInput.value = meal.time || "";
        const saveBtn = document.createElement("button"); saveBtn.className = "record-action-btn"; saveBtn.textContent = "✓"; saveBtn.style.background = "rgba(11,107,255,0.12)";
        const cancelBtn = document.createElement("button"); cancelBtn.className = "record-action-btn delete-btn"; cancelBtn.textContent = "✕";

        textEl.after(contentInput); timeEl.after(timeInput);
        btn.closest(".record-actions").after(saveBtn, cancelBtn);

        const doSave = async () => {
          const newContent = contentInput.value.trim() || meal.content;
          const newTime = timeInput.value || meal.time;
          todayMeals[idx].content = newContent; todayMeals[idx].time = newTime;
          const d = await Storage.get(["mealRecords"]); d.mealRecords[today] = todayMeals;
          await Storage.set({ mealRecords: d.mealRecords });
          showToast("已修改"); updateMealRecords(); renderEatCalendar();
        };
        saveBtn.addEventListener("click", (ev) => { ev.stopPropagation(); doSave(); });
        cancelBtn.addEventListener("click", (ev) => { ev.stopPropagation(); updateMealRecords(); });
      });
    });

    mealRecordsList.querySelectorAll(".delete-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.closest(".meal-item").dataset.idx);
        todayMeals.splice(idx, 1);
        const d = await Storage.get(["mealRecords"]);
        if (!d.mealRecords) d.mealRecords = {};
        if (todayMeals.length === 0) delete d.mealRecords[today]; else d.mealRecords[today] = todayMeals;
        await Storage.set({ mealRecords: d.mealRecords });
        showToast("已删除"); updateMealRecords(); renderEatCalendar();
      });
    });
  }
}

addMealBtn.addEventListener("click", async () => {
  const content = mealInput.value.trim();
  if (!content) { showToast("请输入饮食内容"); return; }

  const today = getToday();
  const time = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
  const type = mealTypeSelect.value;

  const data = await Storage.get(["mealRecords"]);
  const records = data.mealRecords || {};
  if (!records[today]) records[today] = [];
  records[today].push({ content, time, type, timestamp: Date.now() });

  await Storage.set({ mealRecords: records });
  mealInput.value = "";
  renderEatCalendar();
  updateMealRecords();
  showToast("🍽️ 饮食已记录");
});

mealInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addMealBtn.click();
});

// ==================== 编辑弹窗 ====================
const editModal = document.getElementById("editModal");
const editModalTitle = document.getElementById("editModalTitle");
const editModalBody = document.getElementById("editModalBody");
const editModalClose = document.getElementById("editModalClose");

let currentEditDate = null;
let currentEditType = null;

editModalClose.addEventListener("click", () => hideEditModal());
editModal.addEventListener("click", (e) => {
  if (e.target === editModal) hideEditModal();
});

function showEditModal(title, dateStr, type) {
  currentEditDate = dateStr;
  currentEditType = type;
  editModalTitle.textContent = title;
  editModal.classList.add("show");
}

function hideEditModal() {
  editModal.classList.remove("show");
  currentEditDate = null;
  currentEditType = null;
}

// ==================== 吃 - 日历 ====================
const eatCalendarDays = document.getElementById("eatCalendarDays");
const eatCalendarTitle = document.getElementById("eatCalendarTitle");
let eatYear = new Date().getFullYear();
let eatMonth = new Date().getMonth();
let eatTooltipTimeout = null;

async function renderEatCalendar() {
  const firstDay = new Date(eatYear, eatMonth, 1);
  const lastDay = new Date(eatYear, eatMonth + 1, 0);
  const startWeekday = firstDay.getDay();
  eatCalendarTitle.textContent = `${eatYear}年${eatMonth + 1}月`;
  eatCalendarDays.innerHTML = "";

  const data = await Storage.get(["mealRecords"]);
  const records = data.mealRecords || {};
  const today = getToday();

  for (let i = 0; i < startWeekday; i++) {
    const emptyCell = document.createElement("div");
    emptyCell.className = "day-cell empty";
    emptyCell.style.width = "38px";
    emptyCell.style.height = "38px";
    eatCalendarDays.appendChild(emptyCell);
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const cell = document.createElement("div");
    const dateStr = `${eatYear}-${String(eatMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cell.textContent = day;
    cell.className = "day-cell";
    cell.dataset.date = dateStr;
    if (dateStr === today) cell.classList.add("today");
    if (records[dateStr] && records[dateStr].length > 0) cell.classList.add("has-eat");
    cell.addEventListener("mouseenter", (e) => showEatTooltip(e, dateStr));
    cell.addEventListener("mouseleave", hideEatTooltip);
    cell.addEventListener("click", () => {
      hideEatTooltip();
      showEatEditModal(dateStr, records[dateStr] || []);
    });
    eatCalendarDays.appendChild(cell);
  }
}

async function showEatEditModal(dateStr, dayRecords) {
  const typeLabel = { breakfast: "🌅 早餐", lunch: "☀️ 午餐", dinner: "🌙 晚餐", snack: "🍪 加餐" };
  const isToday = dateStr === getToday();
  showEditModal("🍽️ " + formatDateDisplay(dateStr) + " 饮食", dateStr, "eat");

  if (!dayRecords || dayRecords.length === 0) {
    const now = new Date();
    const defaultTimeStr = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;

    editModalBody.innerHTML = `
      <div class="edit-empty" style="margin-bottom:14px">暂无饮食记录</div>
      <div class="edit-input-row">
        <select class="edit-type-select" id="eatAddType">
          <option value="breakfast">🌅 早餐</option><option value="lunch">☀️ 午餐</option>
          <option value="dinner">🌙 晚餐</option><option value="snack">🍪 加餐</option>
        </select>
      </div>
      <div class="edit-input-row">
        <label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="radio" name="eatTimeMode" value="default" checked /> 默认时间
        </label>
        <span id="eatDefaultTimeDisplay" style="font-size:12px;color:#666;margin-left:4px;">${defaultTimeStr}</span>
      </div>
      <div class="edit-input-row" id="eatCustomTimeRow" style="display:none;">
        <input type="time" class="edit-input" id="eatCustomTime" value="${defaultTimeStr}" />
      </div>
      <div class="edit-input-row">
        <label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="radio" name="eatTimeMode" value="custom" /> 自定义时间
        </label>
      </div>
      <div class="edit-input-row">
        <input class="edit-input" type="text" id="eatAddContent" placeholder="吃了什么？" />
      </div>
      <button class="edit-save-btn" id="eatAddBtn" style="background:var(--eat)">+ 添加记录</button>
    `;

    document.querySelectorAll('input[name="eatTimeMode"]').forEach(r => {
      r.addEventListener("change", () => {
        const isCustom = r.value === "custom";
        document.getElementById("eatCustomTimeRow").style.display = isCustom ? "flex" : "none";
      });
    });

    setInterval(() => {
      if (!document.querySelector('input[name="eatTimeMode"]:checked')) return;
      if (document.querySelector('input[name="eatTimeMode"]:checked').value === "default") {
        const n = new Date();
        document.getElementById("eatDefaultTimeDisplay").textContent =
          `${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}`;
      }
    }, 30000);

    document.getElementById("eatAddBtn").addEventListener("click", async () => {
      const type = document.getElementById("eatAddType").value;
      const content = document.getElementById("eatAddContent").value.trim();
      if (!content) { showToast("请输入饮食内容"); return; }

      let recordTime;
      const timeMode = document.querySelector('input[name="eatTimeMode"]:checked')?.value;
      if (timeMode === "custom") {
        const customVal = document.getElementById("eatCustomTime").value;
        if (customVal) {
          const [h, m] = customVal.split(":");
          recordTime = `${h.padStart(2,"0")}:${m.padStart(2,"0")}`;
        } else {
          recordTime = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
        }
      } else {
        recordTime = isToday ? new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) : "补打卡";
      }

      const d = await Storage.get(["mealRecords"]);
      const recs = d.mealRecords || {};
      if (!recs[dateStr]) recs[dateStr] = [];
      recs[dateStr].push({ content, time: recordTime, type, timestamp: Date.now(), isBackfill: !isToday });
      await Storage.set({ mealRecords: recs });
      showToast(isToday ? "🍽️ 饮食已记录" : "🍽️ 补打卡成功");
      renderEatCalendar();
      updateMealRecords();
      const dd = await Storage.get(["mealRecords"]);
      showEatEditModal(dateStr, dd.mealRecords[dateStr] || []);
    });
    return;
  }

  function parseRecordTime(timeStr) {
    if (!timeStr || timeStr === "补打卡") return "";
    const match = timeStr.match(/(\d{1,2}):(\d{2})/);
    return match ? `${match[1].padStart(2,"0")}:${match[2]}` : "";
  }

  editModalBody.innerHTML = dayRecords.map((rec, idx) => {
    const parsedTime = parseRecordTime(rec.time);
    return `
    <div class="edit-record-item" data-index="${idx}">
      <div class="edit-record-header">
        <span class="edit-record-time">${typeLabel[rec.type] || ""} ${rec.time}</span>
        <div class="edit-record-actions">
          <button class="edit-btn-edit" data-action="edit-eat" data-index="${idx}">编辑</button>
          <button class="edit-btn-delete" data-action="delete-eat" data-index="${idx}">删除</button>
        </div>
      </div>
      <div class="edit-record-content" id="eatContent${idx}">${rec.content}</div>
      <div class="edit-input-row" id="eatEditForm${idx}" style="display:none">
        <select class="edit-type-select" id="eatEditType${idx}">
          <option value="breakfast" ${rec.type==='breakfast'?'selected':''}>🌅 早餐</option>
          <option value="lunch" ${rec.type==='lunch'?'selected':''}>☀️ 午餐</option>
          <option value="dinner" ${rec.type==='dinner'?'selected':''}>🌙 晚餐</option>
          <option value="snack" ${rec.type==='snack'?'selected':''}>🍪 加餐</option>
        </select>
      </div>
      <div class="edit-input-row" id="eatEditFormTime${idx}" style="display:none;align-items:center">
        <input type="time" class="edit-input" id="eatEditTime${idx}" value="${parsedTime}" placeholder="HH:mm" style="width:auto;flex:none" />
        <span style="font-size:11px;color:#999;white-space:nowrap;margin-left:12px">修改记录时间</span>
      </div>
      <div class="edit-input-row" id="eatEditFormContent${idx}" style="display:none">
        <input class="edit-input" type="text" id="eatEditContent${idx}" value="${escHtml(rec.content)}" />
        <button class="edit-save-btn" data-action="save-eat" data-index="${idx}">保存修改</button>
      </div>
    </div>
  `;
  }).join("");
}

function escHtml(s) { return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

async function saveEatRecord(idx) {
  const newType = document.getElementById("eatEditType" + idx).value;
  const newContent = document.getElementById("eatEditContent" + idx).value.trim();

  if (!newContent) { showToast("内容不能为空"); return; }

  const data = await Storage.get(["mealRecords"]);
  const records = data.mealRecords || {};
  if (records[currentEditDate] && records[currentEditDate][idx]) {
    records[currentEditDate][idx].type = newType;
    records[currentEditDate][idx].content = newContent;
    await Storage.set({ mealRecords: records });
    showToast("修改成功");
    renderEatCalendar(); updateMealRecords();
    const d = await Storage.get(["mealRecords"]);
    if (d.mealRecords && d.mealRecords[currentEditDate]) showEatEditModal(currentEditDate, d.mealRecords[currentEditDate]);
  }
}

async function deleteEatRecord(idx) {
  if (!confirm("确定要删除这条记录吗？")) return;

  const data = await Storage.get(["mealRecords"]);
  const records = data.mealRecords || {};
  if (records[currentEditDate]) {
    records[currentEditDate].splice(idx, 1);
    if (records[currentEditDate].length === 0) { delete records[currentEditDate]; hideEditModal(); }
    await Storage.set({ mealRecords: records });
    showToast("已删除");
    renderEatCalendar(); updateMealRecords();
    if (records[currentEditDate]) showEatEditModal(currentEditDate, records[currentEditDate]);
  }
}

async function showEatTooltip(e, dateStr) {
  clearTimeout(eatTooltipTimeout);
  eatTooltipTimeout = setTimeout(async () => {
    const data = await Storage.get(["mealRecords"]);
    const records = data.mealRecords || {};
    const dayRecords = records[dateStr] || [];
    document.getElementById("tooltipDate").textContent = formatDateDisplay(dateStr);
    const countEl = document.getElementById("tooltipCount");
    countEl.textContent = `🍽️ ${dayRecords.length}次`;
    countEl.className = "tooltip-poop-count eat-count";

    if (dayRecords.length > 0) {
      const typeLabel = { breakfast: "🌅 早餐", lunch: "☀️ 午餐", dinner: "🌙 晚餐", snack: "🍪 加餐" };
      document.getElementById("tooltipRecords").innerHTML = dayRecords.map(rec => `
        <div class="tooltip-record"><div class="tooltip-record-time">${typeLabel[rec.type]||""} ${rec.time}</div><div class="tooltip-record-remark">${rec.content}</div></div>
      `).join("");
    } else {
      document.getElementById("tooltipRecords").innerHTML = '<div class="tooltip-empty">暂无饮食记录</div>';
    }
    positionTooltip(e);
    document.getElementById("tooltip").classList.add("show");
  }, 100);
}

function hideEatTooltip() {
  clearTimeout(eatTooltipTimeout);
  document.getElementById("tooltip").classList.remove("show");
}

document.getElementById("eatPrevMonth").addEventListener("click", () => {
  eatMonth--; if (eatMonth < 0) { eatMonth = 11; eatYear--; } renderEatCalendar();
});
document.getElementById("eatNextMonth").addEventListener("click", () => {
  eatMonth++; if (eatMonth > 11) { eatMonth = 0; eatYear++; } renderEatCalendar();
});

function initEatPage() { renderEatCalendar(); updateMealRecords(); }

// ==================== 喝 - 喝水提醒 ====================
const DEFAULT_MINUTES = 30;
const timerEl       = document.getElementById("timer");
const hintEl        = document.getElementById("nextHint");
const drinkBtn      = document.getElementById("drinkBtn");
const resetBtn      = document.getElementById("resetBtn");
const intervalSelect= document.getElementById("intervalSelect");
const customRow     = document.getElementById("customRow");
const customIntervalValue = document.getElementById("customIntervalValue");
const customIntervalUnit  = document.getElementById("customIntervalUnit");
const customApplyBtn      = document.getElementById("customApplyBtn");
const timerToggle   = document.getElementById("timerToggle");
const notifToggle   = document.getElementById("notifToggle");
const timerStatus   = document.getElementById("timerStatus");
const notifStatus   = document.getElementById("notifStatus");
const progressBar   = document.getElementById("progressBar");

let intervalMinutes = DEFAULT_MINUTES;
let customMinutes = DEFAULT_MINUTES;
let tickHandle = null;
let isRunning = false;

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
const PRESET_MINUTES = [15, 30, 45, 60];

function getIntervalText(mins) {
  if (mins % 60 === 0) return `每 ${mins / 60} 小时提醒一次`;
  else if (mins >= 1) return `每 ${mins} 分钟提醒一次`;
  else return `每 ${Math.round(mins * 60)} 秒提醒一次`;
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2,"0") + ":" + String(s % 60).padStart(2,"0");
}

function calcRemaining(alarmStartTime, intervalMins) {
  const elapsed = (Date.now() - alarmStartTime) / 1000;
  const total = intervalMins * 60;
  return Math.max(0, total - (elapsed % total));
}

function renderTimer(remainingSec) {
  timerEl.textContent = formatMMSS(remainingSec);
  const ratio = (intervalMinutes * 60) > 0 ? remainingSec / (intervalMinutes * 60) : 0;
  progressBar.style.width = clamp(ratio * 100, 0, 100) + "%";
}

function applyRunningUI(running) {
  isRunning = running;
  timerToggle.checked = running;
  timerStatus.textContent = running ? "运行中" : "未开启";
  drinkBtn.disabled = !running;
  resetBtn.disabled = !running;
  if (running) {
    timerEl.classList.remove("paused");
    progressBar.classList.remove("paused");
  } else {
    timerEl.classList.add("paused");
    progressBar.classList.add("paused");
    timerEl.textContent = "--:--";
    progressBar.style.width = "100%";
    hintEl.textContent = "提醒未开启";
    if (tickHandle) { clearInterval(tickHandle); tickHandle = null; }
  }
}

function startDisplayTicker(alarmStartTime) {
  if (tickHandle) clearInterval(tickHandle);
  tickHandle = setInterval(() => {
    const remaining = calcRemaining(alarmStartTime, intervalMinutes);
    renderTimer(remaining);
  }, 1000);
}

function applyNotifUI(enabled) {
  notifToggle.checked = enabled;
  notifStatus.textContent = enabled ? "已开启" : "未开启";
}

function showCustomRow(show) { if (customRow) customRow.classList.toggle("show", !!show); }

function minutesFromCustomInput() {
  const v = Number(customIntervalValue.value);
  const unit = customIntervalUnit.value;
  if (!Number.isFinite(v) || v <= 0) return null;
  let minutes = unit === "hours" ? v * 60 : unit === "minutes" ? v : v / 60;
  const rounded = Math.round(minutes * 100) / 100;
  if (!Number.isFinite(rounded) || rounded <= 0) return null;
  return clamp(rounded, 0.0167, 24 * 60);
}

function syncCustomInputsFromMinutes(mins) {
  const m = clamp(Number(mins) || DEFAULT_MINUTES, 0.0167, 24 * 60);
  if (m % 1 === 0) { customIntervalUnit.value = "minutes"; customIntervalValue.value = String(m); }
  else { customIntervalUnit.value = "seconds"; customIntervalValue.value = String(Math.round(m * 60)); }
}

async function requestNotifPermission() {
  // Electron 中 Notification API 始终可用
  return true;
}

async function initDrinkTimer() {
  const data = await Storage.get(["intervalMinutes", "customMinutes", "alarmStartTime", "timerRunning", "notifEnabled"]);

  intervalMinutes = data.intervalMinutes || DEFAULT_MINUTES;
  customMinutes = data.customMinutes || data.intervalMinutes || DEFAULT_MINUTES;
  const running = !!data.timerRunning;
  const notifOn = !!data.notifEnabled;
  const isPreset = PRESET_MINUTES.includes(Number(intervalMinutes));

  if (isPreset) {
    const opt = intervalSelect.querySelector(`option[value="${intervalMinutes}"]`);
    if (opt) opt.selected = true;
    showCustomRow(false);
  } else {
    intervalSelect.value = "custom"; showCustomRow(true); syncCustomInputsFromMinutes(intervalMinutes);
  }
  applyNotifUI(notifOn); applyRunningUI(running);

  if (running && data.alarmStartTime) {
    const remaining = calcRemaining(data.alarmStartTime, intervalMinutes);
    hintEl.textContent = getIntervalText(intervalMinutes);
    renderTimer(remaining); startDisplayTicker(data.alarmStartTime);
  }
}

async function updateDrinkUI() {
  const data = await Storage.get(["timerRunning", "alarmStartTime", "intervalMinutes"]);
  const running = !!data.timerRunning;
  if (running && data.alarmStartTime) {
    const remaining = calcRemaining(data.alarmStartTime, data.intervalMinutes || intervalMinutes);
    hintEl.textContent = getIntervalText(data.intervalMinutes || intervalMinutes);
    renderTimer(remaining);
  }
  updateDrinkStats();
}

async function updateDrinkStats() {
  const data = await Storage.get(["drinkRecords"]);
  const records = data.drinkRecords || {};
  const today = getToday();
  const todayCount = records[today] ? records[today].length : 0;

  let weekCount = 0;
  const range = getWeekRange();
  const cur = new Date(range.start);
  while (cur <= range.end) {
    weekCount += (records[formatDate(cur)] || []).length; cur.setDate(cur.getDate() + 1);
  }

  document.getElementById("drinkTodayCount").textContent = todayCount;
  document.getElementById("drinkWeekCount").textContent = weekCount;
}

timerToggle.addEventListener("change", async () => {
  if (timerToggle.checked) {
    const startTime = Date.now();
    await Storage.set({ timerRunning: true, alarmStartTime: startTime });
    window.electronAPI.setAlarm(intervalMinutes);
    applyRunningUI(true);
    hintEl.textContent = getIntervalText(intervalMinutes);
    renderTimer(intervalMinutes * 60); startDisplayTicker(startTime);
    showToast("提醒已开启 ✓");
  } else {
    window.electronAPI.cancelAlarm();
    await Storage.set({ timerRunning: false, notifEnabled: false });
    applyRunningUI(false);
    applyNotifUI(false);
    showToast("提醒已关闭");
  }
});

notifToggle.addEventListener("change", async () => {
  if (notifToggle.checked) {
    // 发送测试通知验证功能
    try {
      const notif = new Notification("喝水提醒", { body: "通知已启用 ✓", icon: "assets/icon128.png" });
      await Storage.set({ notifEnabled: true }); applyNotifUI(true);
      showToast("通知已开启 ✓");
    } catch (e) {
      applyNotifUI(false); showToast("通知不可用");
    }
  } else {
    await Storage.set({ notifEnabled: false }); applyNotifUI(false); showToast("通知已关闭");
  }
});

drinkBtn.addEventListener("click", async () => {
  const startTime = Date.now();
  const today = getToday();
  const time = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });

  const data = await Storage.get(["drinkRecords"]);
  const records = data.drinkRecords || {};
  if (!records[today]) records[today] = [];
  records[today].push({ time, timestamp: Date.now() });
  await Storage.set({ drinkRecords: records, alarmStartTime: startTime });

  window.electronAPI.resetAlarm(intervalMinutes);
  updateDrinkStats();
  hintEl.textContent = getIntervalText(intervalMinutes);
  renderTimer(intervalMinutes * 60); startDisplayTicker(startTime);
  showToast("喝水记录 ✓ 倒计时已重置");
});

resetBtn.addEventListener("click", async () => {
  const startTime = Date.now();
  await Storage.set({ alarmStartTime: startTime });
  window.electronAPI.resetAlarm(intervalMinutes);
  renderTimer(intervalMinutes * 60); startDisplayTicker(startTime);
  showToast("倒计时已重置");
});

intervalSelect.addEventListener("change", async (e) => {
  const v = String(e.target.value);
  if (v === "custom") { showCustomRow(true); syncCustomInputsFromMinutes(customMinutes || intervalMinutes); return; }
  showCustomRow(false); intervalMinutes = Number(v); await Storage.set({ intervalMinutes });
  if (isRunning) {
    const startTime = Date.now();
    await Storage.set({ alarmStartTime: startTime });
    window.electronAPI.resetAlarm(intervalMinutes);
    hintEl.textContent = getIntervalText(intervalMinutes); renderTimer(intervalMinutes * 60); startDisplayTicker(startTime);
    showToast("间隔已更新");
  }
});

customApplyBtn.addEventListener("click", async () => {
  const m = minutesFromCustomInput();
  if (!m) { showToast("请输入有效的时间"); return; }
  customMinutes = m; intervalMinutes = m;
  await Storage.set({ customMinutes, intervalMinutes });
  if (isRunning) {
    const startTime = Date.now();
    await Storage.set({ alarmStartTime: startTime });
    window.electronAPI.resetAlarm(intervalMinutes);
    hintEl.textContent = getIntervalText(intervalMinutes); renderTimer(intervalMinutes * 60); startDisplayTicker(startTime);
  } else {
    hintEl.textContent = getIntervalText(intervalMinutes); renderTimer(intervalMinutes * 60);
  }
  showToast("自定义间隔已应用");
});

// 监听来自主进程的消息
window.electronAPI.onDrinkRecorded(() => updateDrinkStats());

// ==================== 拉/撒 - 排便/排尿打卡（通用日历和打卡逻辑）====================

// 排便模块
let poopYear = new Date().getFullYear();
let poopMonth = new Date().getMonth();
let poopStatsMode = "week";
let poopTooltipTimeout = null;

const poopCalendarTitle = document.getElementById("poopCalendarTitle");
const poopCalendarDays = document.getElementById("poopCalendarDays");
const poopRemarkInput = document.getElementById("poopRemarkInput");
const poopCheckinBtn = document.getElementById("poopCheckinBtn");
const poopTodaySection = document.getElementById("poopTodaySection");
const poopRecordsHeader = document.getElementById("poopRecordsHeader");
const poopRecordsList = document.getElementById("poopRecordsList");
const poopToggleBtn = document.getElementById("poopToggleBtn");
const poopUndoBtn = document.getElementById("poopUndoBtn");
const poopTodayCount = document.getElementById("poopTodayCount");
const poopWeekBtn = document.getElementById("poopWeekBtn");
const poopMonthBtn = document.getElementById("poopMonthBtn");
const poopStatsCount = document.getElementById("poopStatsCount");
const poopStatsLabel = document.getElementById("poopStatsLabel");

let poopIsExpanded = true;

async function renderPoopCalendar() {
  const firstDay = new Date(poopYear, poopMonth, 1);
  const lastDay = new Date(poopYear, poopMonth + 1, 0);
  const startWeekday = firstDay.getDay();
  poopCalendarTitle.textContent = `${poopYear}年${poopMonth + 1}月`;
  poopCalendarDays.innerHTML = "";

  const data = await Storage.get(["poopRecords"]);
  const records = data.poopRecords || {};
  const today = getToday();

  for (let i = 0; i < startWeekday; i++) {
    const c = document.createElement("div"); c.className = "day-cell empty"; c.style.width = "38px"; c.style.height = "38px";
    poopCalendarDays.appendChild(c);
  }
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const cell = document.createElement("div");
    const dateStr = `${poopYear}-${String(poopMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cell.textContent = day; cell.className = "day-cell"; cell.dataset.date = dateStr;
    if (dateStr === today) cell.classList.add("today");
    if (records[dateStr]) cell.classList.add("has-poop");
    cell.addEventListener("mouseenter", (e) => showPoopTooltip(e, dateStr));
    cell.addEventListener("mouseleave", hidePoopTooltip);
    cell.addEventListener("click", () => { hidePoopTooltip(); showPoopEditModal(dateStr, records[dateStr] || []); });
    poopCalendarDays.appendChild(cell);
  }
}

async function showPoopEditModal(dateStr, dayRecords) {
  const isToday = dateStr === getToday();
  showEditModal("💩 " + formatDateDisplay(dateStr) + " 排便", dateStr, "poop");

  if (!dayRecords || dayRecords.length === 0) {
    const now = new Date();
    const defaultTimeStr = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;

    editModalBody.innerHTML = `
      <div class="edit-empty" style="margin-bottom:14px">暂无排便记录</div>
      <div class="edit-input-row">
        <label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="radio" name="poopTimeMode" value="default" checked /> 默认时间
        </label>
        <span id="poopDefaultTimeDisplay" style="font-size:12px;color:#666;margin-left:4px;">${defaultTimeStr}</span>
      </div>
      <div class="edit-input-row" id="poopCustomTimeRow" style="display:none">
        <input type="time" class="edit-input" id="poopCustomTime" value="${defaultTimeStr}" />
      </div>
      <div class="edit-input-row">
        <label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;">
          <input type="radio" name="poopTimeMode" value="custom" /> 自定义时间
        </label>
      </div>
      <div class="edit-input-row">
        <input class="edit-input" type="text" id="poopAddRemark" placeholder="添加备注（可选）" />
      </div>
      <button class="edit-save-btn" id="poopAddBtn" style="background:var(--secondary)">+ 补打卡</button>
    `;

    document.querySelectorAll('input[name="poopTimeMode"]').forEach(r => {
      r.addEventListener("change", () => {
        document.getElementById("poopCustomTimeRow").style.display = r.value === "custom" ? "flex" : "none";
      });
    });

    document.getElementById("poopAddBtn").addEventListener("click", async () => {
      const remark = document.getElementById("poopAddRemark").value.trim();
      let recordTime;
      const timeMode = document.querySelector('input[name="poopTimeMode"]:checked')?.value;
      if (timeMode === "custom") {
        const cv = document.getElementById("poopCustomTime").value;
        if (cv) { const [h,m]=cv.split(":"); recordTime=`${h.padStart(2,"0")}:${m.padStart(2,"0")}`; }
        else recordTime = new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});
      } else {
        recordTime = isToday ? new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}) : "补打卡";
      }

      const d = await Storage.get(["poopRecords"]);
      const recs = d.poopRecords || {}; if (!recs[dateStr]) recs[dateStr] = [];
      recs[dateStr].push({ time:recordTime, remark, timestamp:Date.now(), isBackfill:!isToday });
      await Storage.set({ poopRecords: recs });
      showToast(isToday ? "💩 打卡成功" : "💩 补打卡成功");
      renderPoopCalendar(); updatePoopTodayStatus(); updatePoopStats();
      const dd = await Storage.get(["poopRecords"]); showPoopEditModal(dateStr, dd.poopRecords[dateStr]||[]);
    });
    return;
  }

  function parseRecordTimePoop(timeStr) {
    if (!timeStr || timeStr==="补打卡") return ""; const m=timeStr.match(/(\d{1,2}):(\d{2})/); return m?`${m[1].padStart(2,"0")}:${m[2]}`:"";
  }

  editModalBody.innerHTML = dayRecords.map((rec,idx)=>`
    <div class="edit-record-item" data-index="${idx}">
      <div class="edit-record-header">
        <span class="edit-record-time">第${idx+1}次 ${rec.time}</span>
        <div class="edit-record-actions">
          <button class="edit-btn-edit" data-action="edit-poop" data-index="${idx}">编辑</button>
          <button class="edit-btn-delete" data-action="delete-poop" data-index="${idx}">删除</button>
        </div>
      </div>
      <div class="edit-record-content" id="poopContent${idx}">${rec.remark||"无备注"}</div>
      <div class="edit-input-row" id="poopEditFormTime${idx}" style="display:none;align-items:center">
        <input type="time" class="edit-input" id="poopEditTime${idx}" value="${parseRecordTimePoop(rec.time)}" placeholder="HH:mm" style="width:auto;flex:none" />
        <span style="font-size:11px;color:#999;white-space:nowrap;margin-left:12px">修改记录时间</span>
      </div>
      <div class="edit-input-row" id="poopEditForm${idx}" style="display:none">
        <input class="edit-input" type="text" id="poopEditContent${idx}" value="${escHtml(rec.remark||"")}" placeholder="修改备注（可选）" />
        <button class="edit-save-btn" data-action="save-poop" data-index="${idx}">保存修改</button>
      </div>
    </div>`).join("");
}

async function savePoopRecord(idx) {
  const newRemark = document.getElementById("poopEditContent"+idx).value.trim();
  const data = await Storage.get(["poopRecords"]); const records=data.poopRecords||{};
  if (records[currentEditDate] && records[currentEditDate][idx]) {
    records[currentEditDate][idx].remark=newRemark;
    await Storage.set({ poopRecords:records }); showToast("修改成功");
    renderPoopCalendar(); updatePoopTodayStatus(); updatePoopStats();
    const d=await Storage.get(["poopRecords"]);
    if(d.poopRecords&&d.poopRecords[currentEditDate]) showPoopEditModal(currentEditDate,d.poopRecords[currentEditDate]);
  }
}

async function deletePoopRecord(idx) {
  if(!confirm("确定要删除这条记录吗？"))return;
  const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{};
  if(records[currentEditDate]) {
    records[currentEditDate].splice(idx,1);
    if(records[currentEditDate].length===0){delete records[currentEditDate];hideEditModal();}
    await Storage.set({poopRecords:records}); showToast("已删除");
    renderPoopCalendar();updatePoopTodayStatus();updatePoopStats();
    if(records[currentEditDate]) showPoopEditModal(currentEditDate,records[currentEditDate]);
  }
}

async function showPoopTooltip(e,dateStr){
  clearTimeout(poopTooltipTimeout);
  poopTooltipTimeout=setTimeout(async()=>{
    const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{};
    const dayRecords=records[dateStr]||[];
    document.getElementById("tooltipDate").textContent=formatDateDisplay(dateStr);
    const countEl=document.getElementById("tooltipCount");
    countEl.textContent=`💩 ${dayRecords.length}次`; countEl.className="tooltip-poop-count";

    if(dayRecords.length>0){
      document.getElementById("tooltipRecords").innerHTML=dayRecords.map((rec,i)=>
        `<div class="tooltip-record"><div class="tooltip-record-time">第${i+1}次 ${rec.time}</div>${rec.remark?`<div class="tooltip-record-remark">${rec.remark}</div>`:""}</div>`
      ).join("");
    }else{document.getElementById("tooltipRecords").innerHTML='<div class="tooltip-empty">暂无打卡记录</div>';}
    positionTooltip(e); document.getElementById("tooltip").classList.add("show");
  },100);
}
function hidePoopTooltip(){clearTimeout(poopTooltipTimeout);document.getElementById("tooltip").classList.remove("show");}
function positionTooltip(e){
  const rect=e.target.getBoundingClientRect();
  let left=rect.right+10, top=rect.top-10;
  if(left+260>window.innerWidth)left=rect.left-240; if(left<10)left=10;
  if(top+220>window.innerHeight)top=window.innerHeight-230;if(top<10)top=10;
  document.getElementById("tooltip").style.left=left+"px"; document.getElementById("tooltip").style.top=top+"px";
}

poopToggleBtn.addEventListener("click",()=>{poopIsExpanded=!poopIsExpanded;poopToggleBtn.classList.toggle("collapsed",!poopIsExpanded);poopRecordsList.classList.toggle("collapsed",!poopIsExpanded);});
poopRecordsHeader.addEventListener("click",(e)=>{if(e.target===poopToggleBtn||e.target.closest(".btn-undo"))return;poopIsExpanded=!poopIsExpanded;poopToggleBtn.classList.toggle("collapsed",!poopIsExpanded);poopRecordsList.classList.toggle("collapsed",!poopIsExpanded);});
poopUndoBtn.addEventListener("click",async()=>{
  const today=getToday(); const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{};
  if(!records[today]||records[today].length===0){showToast("今日暂无打卡记录");return;}
  records[today].pop();if(records[today].length===0) delete records[today];
  await Storage.set({poopRecords:records}); renderPoopCalendar();updatePoopTodayStatus();updatePoopStats();showToast("已撤销最近一次打卡");
});
poopCheckinBtn.addEventListener("click",async()=>{
  const today=getToday(); const time=new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});
  const remark=poopRemarkInput.value.trim(); const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{};
  if(!records[today])records[today]=[]; records[today].push({time,remark,timestamp:Date.now()});
  await Storage.set({poopRecords:records}); poopRemarkInput.value="";
  renderPoopCalendar();updatePoopTodayStatus();updatePoopStats();showToast("💩 打卡成功！");
});
async function updatePoopTodayStatus(){
  const today=getToday(); const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{}; const todayRecord=records[today];
  if(todayRecord&&todayRecord.length>0){
    poopTodaySection.style.display="block"; poopTodayCount.textContent=todayRecord.length;
    poopRecordsList.innerHTML = todayRecord.map((rec, idx) => `
      <div class="record-item" data-idx="${idx}">
        <span class="record-time">${rec.time}</span>
        <span class="record-remark rec-text">${rec.remark || "无备注"}</span>
        <div class="record-actions">
          <button class="record-action-btn edit-btn" title="编辑">✏️</button>
          <button class="record-action-btn delete-btn" title="删除">🗑</button>
        </div>
      </div>
    `).join("");

    // 排便记录 - 编辑
    poopRecordsList.querySelectorAll(".edit-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = btn.closest(".record-item");
        if (item.classList.contains("editing")) return;
        const idx = parseInt(item.dataset.idx);
        const rec = todayRecord[idx];
        const textEl = item.querySelector(".rec-text");
        const timeEl = item.querySelector(".record-time");
        item.classList.add("editing");

        textEl.style.display = "none"; timeEl.style.display = "none";
        btn.closest(".record-actions").style.display = "none";

        const remarkInput = document.createElement("input"); remarkInput.className = "record-edit-input"; remarkInput.value = rec.remark || "";
        const timeInput = document.createElement("input"); timeInput.className = "record-time-input"; timeInput.type = "time"; timeInput.value = rec.time || "";
        const saveBtn = document.createElement("button"); saveBtn.className = "record-action-btn"; saveBtn.textContent = "✓"; saveBtn.style.background = "rgba(139,92,246,0.12)";
        const cancelBtn = document.createElement("button"); cancelBtn.className = "record-action-btn delete-btn"; cancelBtn.textContent = "✕";

        textEl.after(remarkInput); timeEl.after(timeInput);
        btn.closest(".record-actions").after(saveBtn, cancelBtn);

        const doSave = async () => {
          const d = await Storage.get(["poopRecords"]); const r = d.poopRecords || {};
          if (r[today] && r[today][idx]) {
            r[today][idx].remark = remarkInput.value.trim() || null;
            if (timeInput.value) r[today][idx].time = timeInput.value;
            await Storage.set({ poopRecords: r });
            showToast("已修改"); updatePoopTodayStatus(); renderPoopCalendar();
          }
        };
        saveBtn.addEventListener("click", (ev) => { ev.stopPropagation(); doSave(); });
        cancelBtn.addEventListener("click", (ev) => { ev.stopPropagation(); updatePoopTodayStatus(); });
      });
    });

    // 排便记录 - 删除
    poopRecordsList.querySelectorAll(".delete-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.closest(".record-item").dataset.idx);
        const d = await Storage.get(["poopRecords"]); const r = d.poopRecords || {};
        if (r[today]) {
          r[today].splice(idx, 1);
          if (!r[today].length) delete r[today];
          await Storage.set({ poopRecords: r });
          showToast("已删除"); updatePoopTodayStatus(); renderPoopCalendar(); updatePoopStats();
        }
      });
    });
  }else{poopTodaySection.style.display="none";}
}
async function updatePoopStats(){
  const data=await Storage.get(["poopRecords"]); const records=data.poopRecords||{}; let count=0;
  if(poopStatsMode==="week"){const range=getWeekRange(); const cur=new Date(range.start),end=new Date(range.end);while(cur<=end){count+=(records[formatDate(cur)]||[]).length;cur.setDate(cur.getDate()+1);}poopStatsLabel.textContent="本周累计";}
  else{const range=getMonthRange(); const cur=new Date(range.start),end=new Date(range.end);while(cur<=end){count+=(records[formatDate(cur)]||[]).length;cur.setDate(cur.getDate()+1);}poopStatsLabel.textContent="本月累计";}
  poopStatsCount.textContent=count;
}
poopWeekBtn.addEventListener("click",()=>{poopStatsMode="week";poopWeekBtn.classList.add("active");poopMonthBtn.classList.remove("active");updatePoopStats();});
poopMonthBtn.addEventListener("click",()=>{poopStatsMode="month";poopMonthBtn.classList.add("active");poopWeekBtn.classList.remove("active");updatePoopStats();});
document.getElementById("poopPrevMonth").addEventListener("click",()=>{poopMonth--;if(poopMonth<0){poopMonth=11;poopYear--;}renderPoopCalendar();});
document.getElementById("poopNextMonth").addEventListener("click",()=>{poopMonth++;if(poopMonth>11){poopMonth=0;poopYear++;}renderPoopCalendar();});

// 排尿模块
let peeYear=new Date().getFullYear(),peeMonth=new Date().getMonth(),peeStatsMode="week",peeTooltipTimeout=null;
const peeCalendarTitle=document.getElementById("peeCalendarTitle"),peeCalendarDays=document.getElementById("peeCalendarDays"),peeRemarkInput=document.getElementById("peeRemarkInput"),peeCheckinBtn=document.getElementById("peeCheckinBtn"),peeTodaySection=document.getElementById("peeTodaySection"),peeRecordsHeader=document.getElementById("peeRecordsHeader"),peeRecordsList=document.getElementById("peeRecordsList"),peeToggleBtn=document.getElementById("peeToggleBtn"),peeUndoBtn=document.getElementById("peeUndoBtn"),peeTodayCount=document.getElementById("peeTodayCount"),peeWeekBtn=document.getElementById("peeWeekBtn"),peeMonthBtn=document.getElementById("peeMonthBtn"),peeStatsCount=document.getElementById("peeStatsCount"),peeStatsLabel=document.getElementById("peeStatsLabel");
let peeIsExpanded=true;

async function renderPeeCalendar(){
  const fd=new Date(peeYear,peeMonth,1),ld=new Date(peeYear,peeMonth+1,0),sw=fd.getDay();
  peeCalendarTitle.textContent=`${peeYear}年${peeMonth+1}月`;peeCalendarDays.innerHTML="";
  const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{},t=getToday();
  for(let i=0;i<sw;i++){const c=document.createElement("div");c.className="day-cell empty";c.style.width="38px";c.style.height="38px";peeCalendarDays.appendChild(c);}
  for(let day=1;day<=ld.getDate();day++){
    const cell=document.createElement("div"),ds=`${peeYear}-${String(peeMonth+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    cell.textContent=day;cell.className="day-cell";cell.dataset.date=ds;if(ds===t)cell.classList.add("today");
    if(r[ds])cell.classList.add("has-pee");
    cell.addEventListener("mouseenter",(e)=>showPeeTooltip(e,ds));cell.addEventListener("mouseleave",hidePeeTooltip);
    cell.addEventListener("click",()=>{hidePeeTooltip();showPeeEditModal(ds,r[ds]||[]);});
    peeCalendarDays.appendChild(cell);
  }
}

async function showPeeEditModal(dateStr,dayRecords){
  const isT=dateStr===getToday();showEditModal("💧 "+formatDateDisplay(dateStr)+" 排尿",dateStr,"pee");
  if(!dayRecords||dayRecords.length===0){
    const n=new Date(),dtS=`${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}`;
    editModalBody.innerHTML=`<div class="edit-empty" style="margin-bottom:14px">暂无排尿记录</div><div class="edit-input-row"><label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="radio" name="peeTimeMode" value="default" checked />默认时间</label><span id="peeDefaultTimeDisplay" style="font-size:12px;color:#666;margin-left:4px">${dtS}</span></div><div class="edit-input-row" id="peeCustomTimeRow" style="display:none"><input type="time" class="edit-input" id="peeCustomTime" value="${dtS}" /></div><div class="edit-input-row"><label style="font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="radio" name="peeTimeMode" value="custom" />自定义时间</label></div><div class="edit-input-row"><input class="edit-input" type="text" id="peeAddRemark" placeholder="添加备注（可选）" /></div><button class="edit-save-btn" id="peeAddBtn" style="background:var(pee)">+ 补打卡</button>`;
    document.querySelectorAll('input[name="peeTimeMode"]').forEach(r=>r.addEventListener("change",()=>{document.getElementById("peeCustomTimeRow").style.display=r.value==="custom"?"flex":"none";}));
    document.getElementById("peeAddBtn").addEventListener("click",async()=>{
      const remark=document.getElementById("peeAddRemark").value.trim();let rt;
      const tm=document.querySelector('input[name="peeTimeMode"]:checked')?.value;
      if(tm==="custom"){const cv=document.getElementById("peeCustomTime").value;if(cv){const[h,m]=cv.split(":");rt=`${h.padStart(2,"0")}:${m.padStart(2,"0")}`;}else rt=new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});}else rt=isT?new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}):"补打卡";
      const da=await Storage.get(["peeRecords"]),rc=da.peeRecords||{};if(!rc[dateStr])rc[dateStr]=[];
      rc[dateStr].push({time:rt,remark,timestamp:Date.now(),isBackfill:!isT});await Storage.set({peeRecords:rc});showToast(isT?"💧 打卡成功":"💧 补打卡成功");renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();const dd=await Storage.get(["peeRecords"]);showPeeEditModal(dateStr,dd.peeRecords[dateStr]||[]);
    });return;
  }
  function pRT(ts){if(!ts||ts==="补打卡")return"";const m=ts.match(/(\d{1,2}):(\d{2})/);return m?`${m[1].padStart(2,"0")}:${m[2]}`:"";}
  editModalBody.innerHTML=dayRecords.map((rec,idx)=>`<div class="edit-record-item" data-index="${idx}"><div class="edit-record-header"><span class="edit-record-time">第${idx+1}次 ${rec.time}</span><div class="edit-record-actions"><button class="edit-btn-edit" data-action="edit-pee" data-index="${idx}">编辑</button><button class="edit-btn-delete" data-action="delete-pee" data-index="${idx}">删除</button></div></div><div class="edit-record-content" id="peeContent${idx}">${rec.remark||"无备注"}</div><div class="edit-input-row" id="peeEditFormTime${idx}" style="display:none;align-items:center"><input type="time" class="edit-input" id="peeEditTime${idx}" value="${pRT(rec.time)}" placeholder="HH:mm" style="width:auto;flex:none"/><span style="font-size:11px;color:#999;white-space:nowrap;margin-left:12px">修改记录时间</span></div><div class="edit-input-row" id="peeEditForm${idx}" style="display:none"><input class="edit-input" type="text" id="peeEditContent${idx}" value="${escHtml(rec.remark||"")}" placeholder="修改备注（可选）"/><button class="edit-save-btn" data-action="save-pee" data-index="${idx}">保存修改</button></div></div>`).join("");
}

async function savePeeRecord(idx){
  const nr=document.getElementById("peeEditContent"+idx).value.trim();const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};
  if(r[currentEditDate]&&r[currentEditDate][idx]){r[currentEditDate][idx].remark=nr;await Storage.set({peeRecords:r});showToast("修改成功");renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();const dd=await Storage.get(["peeRecords"]);if(dd.peeRecords&&dd.peeRecords[currentEditDate])showPeeEditModal(currentEditDate,dd.peeRecords[currentEditDate]);}
}
async function deletePeeRecord(idx){if(!confirm("确定要删除这条记录吗？"))return;const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};if(r[currentEditDate]){r[currentEditDate].splice(idx,1);if(r[currentEditDate].length===0){delete r[currentEditDate];hideEditModal();}await Storage.set({peeRecords:r});showToast("已删除");renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();if(r[currentEditDate])showPeeEditModal(currentEditDate,r[currentEditDate]);}}
async function showPeeTooltip(e,ds){clearTimeout(peeTooltipTimeout);peeTooltipTimeout=setTimeout(async()=>{const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{},dr=r[ds]||[];document.getElementById("tooltipDate").textContent=formatDateDisplay(ds);const ce=document.getElementById("tooltipCount");ce.textContent=`💧 ${dr.length}次`;ce.className="tooltip-poop-count pee-count";if(dr.length>0){document.getElementById("tooltipRecords").innerHTML=dr.map((rec,i)=>`<div class="tooltip-record"><div class="tooltip-record-time">第${i+1}次 ${rec.time}</div>${rec.remark?`<div class="tooltip-record-remark">${rec.remark}</div>`:""}</div>`).join("");}else document.getElementById("tooltipRecords").innerHTML='<div class="tooltip-empty">暂无打卡记录</div>';positionTooltip(e);document.getElementById("tooltip").classList.add("show");},100);}
function hidePeeTooltip(){clearTimeout(peeTooltipTimeout);document.getElementById("tooltip").classList.remove("show");}
peeToggleBtn.addEventListener("click",()=>{peeIsExpanded=!peeIsExpanded;peeToggleBtn.classList.toggle("collapsed",!peeIsExpanded);peeRecordsList.classList.toggle("collapsed",!peeIsExpanded);});
peeRecordsHeader.addEventListener("click",(e)=>{if(e.target===peeToggleBtn||e.target.closest(".btn-undo"))return;peeIsExpanded=!peeIsExpanded;peeToggleBtn.classList.toggle("collapsed",!peeIsExpanded);peeRecordsList.classList.toggle("collapsed",!peeIsExpanded);});
peeUndoBtn.addEventListener("click",async()=>{const t=getToday();const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};if(!r[t]||r[t].length===0){showToast("今日暂无打卡记录");return;}r[t].pop();if(r[t].length===0)delete r[t];await Storage.set({peeRecords:r});renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();showToast("已撤销最近一次打卡");});
peeCheckinBtn.addEventListener("click",async()=>{const t=getToday(),ti=new Date().toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"}),rm=peeRemarkInput.value.trim();const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};if(!r[t])r[t]=[];r[t].push({time:ti,remark:rm,timestamp:Date.now()});await Storage.set({peeRecords:r});peeRemarkInput.value="";renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();showToast("💧 打卡成功！");});
async function updatePeeTodayStatus(){const t=getToday();const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{},tr=r[t];if(tr&&tr.length>0){peeTodaySection.style.display="block";peeTodayCount.textContent=tr.length;    peeRecordsList.innerHTML=tr.map((rec, idx) => `
      <div class="record-item" data-idx="${idx}">
        <span class="record-time pee-time">${rec.time}</span>
        <span class="record-remark rec-text">${rec.remark || "无备注"}</span>
        <div class="record-actions">
          <button class="record-action-btn edit-btn" title="编辑">✏️</button>
          <button class="record-action-btn delete-btn" title="删除">🗑</button>
        </div>
      </div>
    `).join("");

    // 撒尿记录 - 编辑
    peeRecordsList.querySelectorAll(".edit-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = btn.closest(".record-item");
        if (item.classList.contains("editing")) return;
        const idx = parseInt(item.dataset.idx);
        const rec = tr[idx];
        const textEl = item.querySelector(".rec-text");
        const timeEl = item.querySelector(".record-time");
        item.classList.add("editing");

        textEl.style.display = "none"; timeEl.style.display = "none";
        btn.closest(".record-actions").style.display = "none";

        const remarkInput = document.createElement("input"); remarkInput.className = "record-edit-input"; remarkInput.value = rec.remark || "";
        const timeInput = document.createElement("input"); timeInput.className = "record-time-input"; timeInput.type = "time"; timeInput.value = rec.time || "";
        const saveBtn = document.createElement("button"); saveBtn.className = "record-action-btn"; saveBtn.textContent = "✓"; saveBtn.style.background = "rgba(16,185,129,0.12)";
        const cancelBtn = document.createElement("button"); cancelBtn.className = "record-action-btn delete-btn"; cancelBtn.textContent = "✕";

        textEl.after(remarkInput); timeEl.after(timeInput);
        btn.closest(".record-actions").after(saveBtn, cancelBtn);

        const doSave = async () => {
          const d = await Storage.get(["peeRecords"]); const r = d.peeRecords || {};
          if (r[t] && r[t][idx]) {
            r[t][idx].remark = remarkInput.value.trim() || null;
            if (timeInput.value) r[t][idx].time = timeInput.value;
            await Storage.set({ peeRecords: r });
            showToast("已修改"); updatePeeTodayStatus(); renderPeeCalendar();
          }
        };
        saveBtn.addEventListener("click", (ev) => { ev.stopPropagation(); doSave(); });
        cancelBtn.addEventListener("click", (ev) => { ev.stopPropagation(); updatePeeTodayStatus(); });
      });
    });

    // 撒尿记录 - 删除
    peeRecordsList.querySelectorAll(".delete-btn").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.closest(".record-item").dataset.idx);
        const d = await Storage.get(["peeRecords"]); const r = d.peeRecords || {};
        if (r[t]) {
          r[t].splice(idx, 1);
          if (!r[t].length) delete r[t];
          await Storage.set({ peeRecords: r });
          showToast("已删除"); updatePeeTodayStatus(); renderPeeCalendar(); updatePeeStats();
        }
      });
    });}else peeTodaySection.style.display="none";}
async function updatePeeStats(){const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};let c=0;if(peeStatsMode==="week"){const rg=getWeekRange(),cu=new Date(rg.start),en=new Date(rg.end);while(cu<=en){c+=(r[formatDate(cu)]||[]).length;cu.setDate(cu.getDate()+1);}peeStatsLabel.textContent="本周累计";}else{const rg=getMonthRange(),cu=new Date(rg.start),en=new Date(rg.end);while(cu<=en){c+=(r[formatDate(cu)]||[]).length;cu.setDate(cu.getDate()+1);}peeStatsLabel.textContent="本月累计";}peeStatsCount.textContent=c;}
peeWeekBtn.addEventListener("click",()=>{peeStatsMode="week";peeWeekBtn.classList.add("active");peeMonthBtn.classList.remove("active");updatePeeStats();});
peeMonthBtn.addEventListener("click",()=>{peeStatsMode="month";peeMonthBtn.classList.add("active");peeWeekBtn.classList.remove("active");updatePeeStats();});
document.getElementById("peePrevMonth").addEventListener("click",()=>{peeMonth--;if(peeMonth<0){peeMonth=11;peeYear--;}renderPeeCalendar();});
document.getElementById("peeNextMonth").addEventListener("click",()=>{peeMonth++;if(peeMonth>11){peeMonth=0;peeYear++;}renderPeeCalendar();});

// ==================== 编辑弹窗事件委托 ====================
editModalBody.addEventListener("click", (e) => {
  const btn=e.target.closest("button[data-action]");
  if(!btn)return;
  const action=btn.dataset.action, idx=parseInt(btn.dataset.index,10);

  if(action==="edit-eat"){
    document.getElementById("eatEditForm"+idx).style.display="block";
    document.getElementById("eatEditFormTime"+idx).style.display="flex";
    document.getElementById("eatEditFormContent"+idx).style.display="block";
    document.getElementById("eatContent"+idx).style.display="none";
  } else if(action==="save-eat"){
    const nt=document.getElementById("eatEditType"+idx).value,nc=document.getElementById("eatEditContent"+idx).value.trim();
    if(!nc){showToast("内容不能为空");return;}
    let nt2=null;const et=document.getElementById("eatEditTime"+idx);
    if(et&&et.value){const[h,m]=et.value.split(":");nt2=`${h.padStart(2,"0")}:${m.padStart(2,"0")}`;}
    (async()=>{const d=await Storage.get(["mealRecords"]),r=d.mealRecords||{};if(r[currentEditDate]&&r[currentEditDate][idx]){r[currentEditDate][idx].type=nt;r[currentEditDate][idx].content=nc;if(nt2)r[currentEditDate][idx].time=nt2;await Storage.set({mealRecords:r});showToast("修改成功");renderEatCalendar();updateMealRecords();const dd=await Storage.get(["mealRecords"]);if(dd.mealRecords&&dd.mealRecords[currentEditDate])showEatEditModal(currentEditDate,dd.mealRecords[currentEditDate]);}})();
  } else if(action==="delete-eat"){
    if(!confirm("确定要删除这条记录吗？"))return;
    (async()=>{const d=await Storage.get(["mealRecords"]),r=d.mealRecords||{};if(r[currentEditDate]){r[currentEditDate].splice(idx,1);if(r[currentEditDate].length===0){delete r[currentEditDate];hideEditModal();}await Storage.set({mealRecords:r});showToast("已删除");renderEatCalendar();updateMealRecords();if(r[currentEditDate])showEatEditModal(currentEditDate,r[currentEditDate]);}})();
  }
  else if(action==="edit-poop"){
    document.getElementById("poopEditFormTime"+idx).style.display="flex";
    document.getElementById("poopEditForm"+idx).style.display="block";
    document.getElementById("poopContent"+idx).style.display="none";
  } else if(action==="save-poop"){
    const nr=document.getElementById("poopEditContent"+idx).value.trim();let nt=null;
    const et=document.getElementById("poopEditTime"+idx);
    if(et&&et.value){const[h,m]=et.value.split(":");nt=`${h.padStart(2,"0")}:${m.padStart(2,"0")}`;}
    (async()=>{const d=await Storage.get(["poopRecords"]),r=d.poopRecords||{};if(r[currentEditDate]&&r[currentEditDate][idx]){if(nt)r[currentEditDate][idx].time=nt;r[currentEditDate][idx].remark=nr;await Storage.set({poopRecords:r});showToast("修改成功");renderPoopCalendar();updatePoopTodayStatus();updatePoopStats();const dd=await Storage.get(["poopRecords"]);if(dd.poopRecords&&dd.poopRecords[currentEditDate])showPoopEditModal(currentEditDate,dd.poopRecords[currentEditDate]);}})();
  } else if(action==="delete-poop"){deletePoopRecord(idx);}
  else if(action==="edit-pee"){
    document.getElementById("peeEditFormTime"+idx).style.display="flex";
    document.getElementById("peeEditForm"+idx).style.display="block";
    document.getElementById("peeContent"+idx).style.display="none";
  } else if(action==="save-pee"){
    const nr=document.getElementById("peeEditContent"+idx).value.trim();let nt=null;
    const et=document.getElementById("peeEditTime"+idx);
    if(et&&et.value){const[h,m]=et.value.split(":");nt=`${h.padStart(2,"0")}:${m.padStart(2,"0")}`;}
    (async()=>{const d=await Storage.get(["peeRecords"]),r=d.peeRecords||{};if(r[currentEditDate]&&r[currentEditDate][idx]){if(nt)r[currentEditDate][idx].time=nt;r[currentEditDate][idx].remark=nr;await Storage.set({peeRecords:r});showToast("修改成功");renderPeeCalendar();updatePeeTodayStatus();updatePeeStats();const dd=await Storage.get(["peeRecords"]);if(dd.peeRecords&&dd.peeRecords[currentEditDate])showPeeEditModal(currentEditDate,dd.peeRecords[currentEditDate]);}})();
  } else if(action==="delete-pee"){deletePeeRecord(idx)}
});

// ==================== 功能开关侧边栏 ====================
const sidebar = document.getElementById("sidebar");
const appMain = document.querySelector(".app-main");
const sidebarToggle = document.getElementById("sidebarToggle");

sidebarToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  const isOpen = sidebar.classList.toggle("open");
  sidebarToggle.classList.toggle("active", isOpen);
});

// 点击页面其他区域关闭侧边栏
document.addEventListener("click", (e) => {
  if (!sidebar.contains(e.target) && !sidebarToggle.contains(e.target)) {
    sidebar.classList.remove("open");
    sidebarToggle.classList.remove("active");
  }
});

// 功能开关控制
const moduleMap = { eat: "pageEat", drink: "pageDrink", poop: "pagePoop", pee: "pagePee" };
const navMap = { eat: "navEat", drink: "navDrink", poop: "navPoop", pee: "navPee" };

Object.keys(moduleMap).forEach(key => {
  const toggle = document.getElementById("toggle" + key.charAt(0).toUpperCase() + key.slice(1));
  if (!toggle) return;
  toggle.addEventListener("change", () => {
    const enabled = toggle.checked;
    moduleEnabled[key] = enabled;
    document.getElementById(moduleMap[key]).style.display = enabled ? "" : "none";
    document.getElementById(navMap[key]).style.display = enabled ? "" : "none";
    // 如果关闭的是当前激活的页面，自动切换到第一个可用页面
    if (!enabled) {
      const activePage = document.querySelector(".page.active");
      if (activePage && activePage.id === moduleMap[key]) {
        for (const [k, pageId] of Object.entries(moduleMap)) {
          const t = document.getElementById("toggle" + k.charAt(0).toUpperCase() + k.slice(1));
          if (t && t.checked) { switchTab(k); break; }
        }
      }
    }
    // 持久化设置
    try { localStorage.setItem(`dt_module_${key}`, enabled ? "1" : "0"); } catch (_) {}
  });
  // 恢复上次设置
  try {
    const saved = localStorage.getItem(`dt_module_${key}`);
    if (saved === "0") { toggle.checked = false; moduleEnabled[key] = false; toggle.dispatchEvent(new Event("change")); }
  } catch (_) {}
});

// ==================== 喝水提醒弹窗 ====================
const drinkReminderOverlay = document.getElementById("drinkReminderOverlay");
const drinkConfirmBtn = document.getElementById("drinkConfirmBtn");
const drinkSkipBtn = document.getElementById("drinkSkipBtn");

// 监听主进程发来的提醒消息
if (window.electronAPI && window.electronAPI.onDrinkReminder) {
  window.electronAPI.onDrinkReminder(() => { showDrinkReminder(); });
}

function showDrinkReminder() {
  drinkReminderOverlay.classList.add("show");
}

function hideDrinkReminder() {
  drinkReminderOverlay.classList.remove("show");
}

// "我喝了" — 记录喝水 + 重置倒计时
drinkConfirmBtn.addEventListener("click", async () => {
  hideDrinkReminder();
  // 直接调用已有的"我喝了"逻辑（drinkBtn）
  const btn = document.getElementById("drinkBtn");
  if (btn) btn.click();
});

// "我没喝" — 关闭弹窗，不记录
drinkSkipBtn.addEventListener("click", () => {
  hideDrinkReminder();
});

// 点击遮罩层也可关闭
drinkReminderOverlay.addEventListener("click", (e) => {
  if (e.target === drinkReminderOverlay) hideDrinkReminder();
});

// ==================== 初始化 ====================
try {
  document.getElementById("navEat").addEventListener("click", () => switchTab("eat"));
  document.getElementById("navDrink").addEventListener("click", () => switchTab("drink"));
  document.getElementById("navPoop").addEventListener("click", () => switchTab("poop"));
  document.getElementById("navPee").addEventListener("click", () => switchTab("pee"));

  // 默认显示喝水页面
  switchTab("drink");
  initDrinkTimer();
  updateDrinkStats();
} catch (e) {
  console.error('[Init Error]', e.message, e.stack);
}

}); // end DOMContentLoaded
