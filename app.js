const STORAGE_KEY = "money-planner-v1";
const FIELDS = [
  "income",
  "spending",
  "actual-living",
  "actual-rent",
  "actual-fun",
  "actual-invest"
];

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
}

function onChange() {
  save();
  render();
}

function init() {
  load();
  for (const id of FIELDS) {
    $(id).addEventListener("input", onChange);
  }
  render();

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
