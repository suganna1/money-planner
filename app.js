const STORAGE_KEY = "money-planner-v1";
const LOG_KEY = "money-planner-logs-v1";
const FIELDS = [
  "income",
  "spending",
  "actual-living",
  "actual-rent",
  "actual-fun",
  "actual-invest"
];

const KINDS = {
  invest: {
    totalId: "total-invest",
    listId: "list-invest",
    formId: "form-invest",
    monthId: "month-invest",
    amountId: "amount-invest",
    logBtnId: "log-invest",
    totalLabel: "Total invested"
  },
  spare: {
    totalId: "total-spare",
    listId: "list-spare",
    formId: "form-spare",
    monthId: "month-spare",
    amountId: "amount-spare",
    logBtnId: "log-spare",
    totalLabel: "Total saved"
  }
};

let logs = { invest: {}, spare: {} };
const editingMonth = { invest: null, spare: null };

function $(id) {
  return document.getElementById(id);
}

function readNumber(id) {
  const raw = $(id).value;
  if (raw === "" || raw == null) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function gbp(n) {
  const rounded = Math.round(n * 100) / 100;
  const digits = Number.isInteger(rounded) ? 0 : 2;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(rounded);
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return;
    for (const id of FIELDS) {
      if (saved[id] != null && saved[id] !== "") $(id).value = saved[id];
    }
  } catch (err) {
    // Ignore unreadable local data and start fresh.
  }
}

function save() {
  const data = {};
  for (const id of FIELDS) data[id] = $(id).value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    // Storage may be full or blocked; the numbers still show on screen.
  }
}

function emptyLogs() {
  return { invest: {}, spare: {} };
}

function loadLogs() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOG_KEY) || "null");
    if (!saved || typeof saved !== "object") return emptyLogs();
    const next = emptyLogs();
    for (const kind of ["invest", "spare"]) {
      const src = saved[kind];
      if (!src || typeof src !== "object" || Array.isArray(src)) continue;
      for (const [month, amount] of Object.entries(src)) {
        const n = Number(amount);
        if (/^\d{4}-\d{2}$/.test(month) && Number.isFinite(n) && n >= 0) {
          next[kind][month] = Math.round(n * 100) / 100;
        }
      }
    }
    return next;
  } catch (err) {
    return emptyLogs();
  }
}

function saveLogs() {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(logs));
  } catch (err) {
    // Storage may be full or blocked; the list still shows on screen.
  }
}

function currentMonth() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function formatMonth(ym) {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  return new Date(Number(match[1]), Number(match[2]) - 1, 1)
    .toLocaleString("en-GB", { month: "short", year: "numeric" });
}

function logTotal(kind) {
  return Object.values(logs[kind]).reduce((sum, n) => sum + n, 0);
}

function closeLogForm(kind) {
  const cfg = KINDS[kind];
  $(cfg.formId).hidden = true;
  $(cfg.logBtnId).hidden = false;
  $(cfg.monthId).value = "";
  $(cfg.amountId).value = "";
  editingMonth[kind] = null;
}

function openLogForm(kind, month, amount) {
  const cfg = KINDS[kind];
  editingMonth[kind] = month && logs[kind][month] != null ? month : null;
  $(cfg.monthId).value = month || currentMonth();
  $(cfg.amountId).value = amount != null ? String(amount) : "";
  $(cfg.formId).hidden = false;
  $(cfg.logBtnId).hidden = true;
  $(cfg.amountId).focus();
}

function renderLog(kind) {
  const cfg = KINDS[kind];
  $(cfg.totalId).textContent = cfg.totalLabel + ": " + gbp(logTotal(kind));
  const list = $(cfg.listId);
  list.replaceChildren();
  const months = Object.keys(logs[kind]).sort();
  list.hidden = months.length === 0;
  for (const month of months) {
    const amount = logs[kind][month];
    const li = document.createElement("li");
    li.dataset.month = month;

    const monthEl = document.createElement("span");
    monthEl.className = "log-month";
    monthEl.textContent = formatMonth(month);

    const amountEl = document.createElement("span");
    amountEl.className = "log-amount";
    amountEl.textContent = gbp(amount);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "log-edit";
    editBtn.textContent = "Edit";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "log-delete";
    deleteBtn.textContent = "Delete";

    li.append(monthEl, amountEl, editBtn, deleteBtn);
    list.append(li);
  }
}

function renderLogs() {
  renderLog("invest");
  renderLog("spare");
}

function saveLogEntry(kind) {
  const cfg = KINDS[kind];
  const month = $(cfg.monthId).value;
  const amount = readNumber(cfg.amountId);
  if (!/^\d{4}-\d{2}$/.test(month)) {
    $(cfg.monthId).focus();
    return;
  }
  if (amount == null) {
    $(cfg.amountId).focus();
    return;
  }

  const existing = logs[kind][month];
  const fromEdit = editingMonth[kind];
  const replacingOther = existing != null && fromEdit !== month;

  if (replacingOther) {
    const ok = confirm(
      "Replace " + formatMonth(month) + " (" + gbp(existing) + ") with " + gbp(amount) + "?"
    );
    if (!ok) return;
  }

  logs[kind][month] = amount;
  if (fromEdit && fromEdit !== month) delete logs[kind][fromEdit];
  saveLogs();
  closeLogForm(kind);
  renderLog(kind);
}

function deleteLogEntry(kind, month) {
  const existing = logs[kind][month];
  if (existing == null) return;
  const ok = confirm("Delete " + formatMonth(month) + " (" + gbp(existing) + ")?");
  if (!ok) return;
  delete logs[kind][month];
  if (editingMonth[kind] === month) closeLogForm(kind);
  saveLogs();
  renderLog(kind);
}

function setStatus(cardId, statusId, tone, text) {
  const card = $(cardId);
  card.classList.remove("green", "yellow", "red");
  if (tone) card.classList.add(tone);
  $(statusId).textContent = text || "";
}

function ceilingStatus(actual, limit) {
  if (actual <= limit) return { tone: "green", label: "Within the rule" };
  if (actual <= limit * 1.1) return { tone: "yellow", label: "Close — within 10% of the limit" };
  return { tone: "red", label: "Over the limit" };
}

function investStatus(actual, target) {
  if (actual >= target) return { tone: "green", label: "On or above the target" };
  if (actual >= target * 0.9) return { tone: "yellow", label: "Close — at least 90% of the target" };
  return { tone: "red", label: "Below the target" };
}

function render() {
  const income = readNumber("income");
  const spending = readNumber("spending");
  const results = $("results");

  if (income == null) {
    results.hidden = true;
    return;
  }

  results.hidden = false;

  const living = income * 0.5;
  const rent = income * 0.35;
  const fun = income * 0.05;
  const invest = income * 0.2;
  const replace = income * 300;
  const spare = income - living - fun - invest;
  const emergency = spending == null ? null : spending * 3;

  $("val-replace").textContent = gbp(replace);
  $("val-living").textContent = gbp(living);
  $("val-rent").textContent = gbp(rent);
  $("val-fun").textContent = gbp(fun);
  $("val-invest").textContent = gbp(invest);
  $("val-emergency").textContent = emergency == null ? "—" : gbp(emergency);
  $("val-spare").textContent = gbp(spare);
  $("hint-spare").textContent = "The 25% left over, so every pound is accounted for.";

  const actualLiving = readNumber("actual-living");
  const actualRent = readNumber("actual-rent");
  const actualFun = readNumber("actual-fun");
  const actualInvest = readNumber("actual-invest");

  if (actualLiving == null) setStatus("card-living", "status-living", null, "");
  else {
    const s = ceilingStatus(actualLiving, living);
    setStatus("card-living", "status-living", s.tone, s.label);
  }

  if (actualRent == null) setStatus("card-rent", "status-rent", null, "");
  else {
    const s = ceilingStatus(actualRent, rent);
    setStatus("card-rent", "status-rent", s.tone, s.label);
  }

  if (actualFun == null) setStatus("card-fun", "status-fun", null, "");
  else {
    const s = ceilingStatus(actualFun, fun);
    setStatus("card-fun", "status-fun", s.tone, s.label);
  }

  if (actualInvest == null) setStatus("card-invest", "status-invest", null, "");
  else {
    const s = investStatus(actualInvest, invest);
    setStatus("card-invest", "status-invest", s.tone, s.label);
  }

  const actualSpareEl = $("actual-spare");
  if (actualLiving != null && actualFun != null && actualInvest != null) {
    const actualSpare = income - actualLiving - actualFun - actualInvest;
    actualSpareEl.hidden = false;
    actualSpareEl.innerHTML = "<span>Your actual spare</span>" + gbp(actualSpare);
  } else {
    actualSpareEl.hidden = true;
    actualSpareEl.textContent = "";
  }

  renderLogs();
}

function onChange() {
  save();
  render();
}

function bindLog(kind) {
  const cfg = KINDS[kind];
  $(cfg.logBtnId).addEventListener("click", () => {
    const month = currentMonth();
    const existing = logs[kind][month];
    openLogForm(kind, month, existing != null ? existing : null);
  });
  $("save-" + kind).addEventListener("click", () => saveLogEntry(kind));
  $("cancel-" + kind).addEventListener("click", () => closeLogForm(kind));
  $(cfg.listId).addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;
    const li = btn.closest("li");
    if (!li) return;
    const month = li.dataset.month;
    if (btn.classList.contains("log-edit")) {
      openLogForm(kind, month, logs[kind][month]);
    } else if (btn.classList.contains("log-delete")) {
      deleteLogEntry(kind, month);
    }
  });
}

function init() {
  load();
  logs = loadLogs();
  for (const id of FIELDS) {
    $(id).addEventListener("input", onChange);
  }
  bindLog("invest");
  bindLog("spare");
  render();
  renderLogs();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").then((reg) => { reg.update(); });
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
  }
}

document.addEventListener("DOMContentLoaded", init);
