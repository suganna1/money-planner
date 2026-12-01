const STORAGE_KEY = "money-planner-v1";
const LOG_KEY = "money-planner-logs-v1";
const FUEL_DEFAULT = 140;
const FIELDS = [
  "income",
  "spending",
  "fuel",
  "actual-living",
  "actual-fun",
  "actual-invest"
];

const KINDS = {
  invest: {
    totalId: "total-invest",
    listId: "list-invest",
    saveBtnId: "save-invest",
    valueId: "val-invest",
    totalLabel: "Total invested"
  },
  spare: {
    totalId: "total-spare",
    listId: "list-spare",
    saveBtnId: "save-spare",
    valueId: "val-spare",
    totalLabel: "Total saved"
  }
};

let logs = { invest: {}, spare: {} };
const savedTimers = { invest: null, spare: null };
let toastTimer = null;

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
  if ($("fuel").value === "") $("fuel").value = String(FUEL_DEFAULT);
}

function save() {
  const data = {};
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (existing && typeof existing === "object") {
      // Keep previously saved fields, including ones no longer shown.
      Object.assign(data, existing);
    }
  } catch (err) {
    // Ignore unreadable local data.
  }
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

function parseEntry(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const n = Number(value.amount);
    if (!Number.isFinite(n) || n < 0) return null;
    const date = typeof value.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
      ? value.date
      : null;
    return { amount: Math.round(n * 100) / 100, date };
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return { amount: Math.round(n * 100) / 100, date: null };
}

function loadLogs() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOG_KEY) || "null");
    if (!saved || typeof saved !== "object") return emptyLogs();
    const next = emptyLogs();
    for (const kind of ["invest", "spare"]) {
      const src = saved[kind];
      if (!src || typeof src !== "object" || Array.isArray(src)) continue;
      for (const [month, value] of Object.entries(src)) {
        if (!/^\d{4}-\d{2}$/.test(month)) continue;
        const entry = parseEntry(value);
        if (entry) next[kind][month] = entry;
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

function todayISO() {
  const d = new Date();
  return d.getFullYear() + "-"
    + String(d.getMonth() + 1).padStart(2, "0") + "-"
    + String(d.getDate()).padStart(2, "0");
}

function currentMonth() {
  return todayISO().slice(0, 7);
}

function formatMonth(ym) {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  return new Date(Number(match[1]), Number(match[2]) - 1, 1)
    .toLocaleString("en-GB", { month: "short", year: "numeric" });
}

function formatEntryDate(month, entry) {
  if (entry && entry.date) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(entry.date);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        .toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    }
  }
  return formatMonth(month);
}

function logAmount(entry) {
  return entry && typeof entry === "object" ? entry.amount : Number(entry);
}

function logTotal(kind) {
  return Object.values(logs[kind]).reduce((sum, entry) => sum + logAmount(entry), 0);
}

function currentTarget(kind) {
  const income = readNumber("income");
  if (income == null) return null;
  if (kind === "invest") return Math.round(income * 0.2 * 100) / 100;
  const living = income * 0.5;
  const fun = income * 0.05;
  const invest = income * 0.2;
  return Math.round((income - living - fun - invest) * 100) / 100;
}

function showSaved(kind) {
  const toast = $("toast");
  toast.textContent = "Saved";
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1600);

  const btn = $(KINDS[kind].saveBtnId);
  btn.textContent = "Saved";
  btn.classList.add("just-saved");
  clearTimeout(savedTimers[kind]);
  savedTimers[kind] = setTimeout(() => {
    btn.textContent = "Save";
    btn.classList.remove("just-saved");
  }, 1600);
}

function renderLog(kind) {
  const cfg = KINDS[kind];
  $(cfg.totalId).textContent = cfg.totalLabel + ": " + gbp(logTotal(kind));
  const list = $(cfg.listId);
  list.replaceChildren();
  const months = Object.keys(logs[kind]).sort();
  list.hidden = months.length === 0;
  for (const month of months) {
    const entry = logs[kind][month];
    const li = document.createElement("li");
    li.dataset.month = month;

    const dateEl = document.createElement("span");
    dateEl.className = "log-date";
    dateEl.textContent = formatEntryDate(month, entry);

    const amountEl = document.createElement("span");
    amountEl.className = "log-amount";
    amountEl.textContent = gbp(logAmount(entry));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "log-edit";
    editBtn.textContent = "Edit";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "log-delete";
    deleteBtn.textContent = "Delete";

    li.append(dateEl, amountEl, editBtn, deleteBtn);
    list.append(li);
  }
}

function renderLogs() {
  renderLog("invest");
  renderLog("spare");
}

function saveCurrent(kind) {
  const amount = currentTarget(kind);
  if (amount == null) return;
  const today = todayISO();
  const month = today.slice(0, 7);
  if (logs[kind][month] != null) {
    const ok = confirm("Already saved for " + formatMonth(month) + ". Replace?");
    if (!ok) return;
  }
  logs[kind][month] = { amount, date: today };
  saveLogs();
  renderLog(kind);
  showSaved(kind);
}

function editLogEntry(kind, month) {
  const existing = logs[kind][month];
  if (existing == null) return;
  const current = logAmount(existing);
  const label = formatEntryDate(month, existing);
  const raw = prompt("Edit amount for " + label, String(current));
  if (raw == null) return;
  const n = Number(String(raw).replace(/£/g, "").trim());
  if (!Number.isFinite(n) || n < 0) return;
  logs[kind][month] = {
    amount: Math.round(n * 100) / 100,
    date: existing.date || null
  };
  saveLogs();
  renderLog(kind);
}

function deleteLogEntry(kind, month) {
  const existing = logs[kind][month];
  if (existing == null) return;
  const ok = confirm(
    "Delete " + formatEntryDate(month, existing) + " (" + gbp(logAmount(existing)) + ")?"
  );
  if (!ok) return;
  delete logs[kind][month];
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
  const fun = income * 0.05;
  const invest = income * 0.2;
  const replace = income * 300;
  const spare = income - living - fun - invest;
  const emergency = spending == null ? null : spending * 3;

  $("val-replace").textContent = gbp(replace);
  $("val-living").textContent = gbp(living);
  $("val-fun").textContent = gbp(fun);
  $("val-invest").textContent = gbp(invest);
  $("val-emergency").textContent = emergency == null ? "—" : gbp(emergency);
  $("val-spare").textContent = gbp(spare);
  $("hint-spare").textContent = "The 25% left over, so every pound is accounted for.";

  const actualLiving = readNumber("actual-living");
  const actualFun = readNumber("actual-fun");
  const actualInvest = readNumber("actual-invest");

  if (actualLiving == null) setStatus("card-living", "status-living", null, "");
  else {
    const s = ceilingStatus(actualLiving, living);
    setStatus("card-living", "status-living", s.tone, s.label);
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
  $(cfg.saveBtnId).addEventListener("click", () => saveCurrent(kind));
  $(cfg.listId).addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;
    const li = btn.closest("li");
    if (!li) return;
    const month = li.dataset.month;
    if (btn.classList.contains("log-edit")) {
      editLogEntry(kind, month);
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
