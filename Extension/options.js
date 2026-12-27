const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const PROFILE_FIELDS = [
  ["firstName", "First name"],
  ["lastName", "Last name"],
  ["fullName", "Full name"],
  ["email", "Email"],
  ["phone", "Phone (e.g. +91 98XXXXXXXX)"],
  ["address", "Street address (optional)"],
  ["city", "Current city"],
  ["state", "State / Province"],
  ["postalCode", "PIN / Postal / ZIP code"],
  ["country", "Country (e.g. India)"],
  ["nationality", "Nationality (e.g. Indian)"],
  ["workAuthCountries", "Authorized to work in (countries, e.g. India)"],
  ["experienceYears", "Total experience (years, e.g. 1)"],
  ["linkedin", "LinkedIn URL"],
  ["github", "GitHub URL"],
  ["portfolio", "Portfolio URL (optional)"],
  ["currentCompany", "Current company"],
  ["currentTitle", "Current title"],
  ["pastEmployers", "Past employers (comma-separated, for 'Worked here before?')"],
  ["currentCtcLpa", "Current CTC (e.g. 8.5 for LPA, or 850000 for INR — auto-converts)"],
  ["expectedCtcLpa", "Expected CTC (e.g. 12 for LPA, or 1200000 for INR — auto-converts)"],
  ["noticeDays", "Notice period (numeric days, e.g. 14)"],
  ["relocate", "Willing to relocate (Yes / No)"],
  ["college", "College / University"],
  ["degree", "Degree (e.g. B.Tech)"],
  ["branch", "Branch / Major (e.g. Computer Science)"],
  ["graduationYear", "Graduation year (e.g. 2025)"],
  ["cgpa", "CGPA (e.g. 8.60)"],
  ["percentage", "Percentage % (optional, e.g. 86)"],
];

const DEFAULT_AI_CONFIG = {
  apiKey: "",
  model: "gemini-3.5-flash-lite",
  autoDraftPerJob: true,
  attachPdfEveryCall: false,
  webProvider: "gemini",
};

const DEFAULT_FINDER = {
  boards: [],
  titles: [
    "data engineer", "data analyst", "analytics engineer",
    "data scientist", "software engineer", "sde", "swe",
    "backend", "back-end", "ai engineer", "ml engineer", "machine learning",
    "full stack", "full-stack", "fullstack", "business analyst", "product analyst",
  ],
  skipTitles: [
    "senior", "sr", "sr.", "staff", "principal", "lead", "manager",
    "director", "intern", "architect", "ii", "iii", "iv",
    "sde 2", "sde-2", "l5", "l6",
  ],
  locations: [
    "india", "hyderabad", "bengaluru", "bangalore", "pune",
    "mumbai", "gurgaon", "gurugram", "noida", "chennai",
  ],
  skills: [
    "python", "sql", "postgresql", "typescript", "java", "c++",
    "spanner", "etl", "data warehouse", "protobuf", "grpc", "rest api",
    "mysql", "rabbitmq", "lambda", "flask", "react", "node.js",
    "rag", "llm", "tableau", "ci/cd",
  ],
  maxYears: 2,
  minSkills: 3,
  maxOpenTabs: 3,
  pollMinutes: 60,
};

const grid = document.getElementById("fields");
const bioEl = document.getElementById("bio");
const statusEl = document.getElementById("status");
const resumeNameEl = document.getElementById("resumeName");
const savedCountEl = document.getElementById("savedCount");
const queueCountsEl = document.getElementById("queueCounts");
const scanErrorsEl = document.getElementById("scanErrors");
const queueListEl = document.getElementById("queueList");
const qaListEl = document.getElementById("qaList");
const workHistoryListEl = document.getElementById("workHistoryList");
const inputs = {};

function isPlainObject(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function cleanKey(t) {
  return (t || "").toLowerCase().replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
}

function normalizeUrlField(val) {
  const s = (val || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

function isSafeHttpUrl(url) {
  return /^https?:\/\//i.test((url || "").trim());
}

function normalizeWorkHistory(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => isPlainObject(item))
    .slice(0, 8)
    .map((item) => {
      const endDate = String(item.endDate || "").trim();
      const current = Boolean(item.current) || /^present$/i.test(endDate);
      return {
        company: String(item.company || "").trim(),
        title: String(item.title || "").trim(),
        location: String(item.location || "").trim(),
        startDate: String(item.startDate || "").trim(),
        endDate: current && !endDate ? "Present" : endDate,
        current,
        summary: String(item.summary || "").trim(),
      };
    })
    .filter((item) => item.company || item.title || item.summary);
}

function readWorkHistoryFromDom(keepEmpty = false) {
  const rows = [];
  for (const card of workHistoryListEl.querySelectorAll(".workCard")) {
    const get = (cls) => card.querySelector(`.${cls}`)?.value?.trim() || "";
    const current = Boolean(card.querySelector(".whCurrent")?.checked);
    const endDate = get("whEnd");
    const entry = {
      company: get("whCompany"),
      title: get("whTitle"),
      location: get("whLocation"),
      startDate: get("whStart"),
      endDate: current && !endDate ? "Present" : endDate,
      current: current || /^present$/i.test(endDate),
      summary: get("whSummary"),
    };
    if (keepEmpty || entry.company || entry.title || entry.summary) rows.push(entry);
  }
  return rows;
}

function renderWorkHistory(list) {
  workHistoryListEl.textContent = "";
  const items = Array.isArray(list) ? list : [];
  if (!items.length) {
    const empty = document.createElement("div");
    empty.style.cssText = "font-size:12px;color:#666;padding:6px 0;";
    empty.textContent = "No verified roles added yet. Click '+ Add Role' or extract from your Resume PDF.";
    workHistoryListEl.appendChild(empty);
    return;
  }

  items.forEach((item, idx) => {
    const card = document.createElement("div");
    card.className = "workCard";
    const topGrid = document.createElement("div");
    topGrid.className = "grid";

    const addField = (labelText, cls, val, placeholder = "") => {
      const lbl = document.createElement("label");
      lbl.textContent = labelText;
      const inp = document.createElement("input");
      inp.className = cls;
      inp.value = val || "";
      if (placeholder) inp.placeholder = placeholder;
      lbl.appendChild(inp);
      topGrid.appendChild(lbl);
      return inp;
    };

    addField("Company", "whCompany", item.company, "e.g. Acme Corp");
    addField("Job Title", "whTitle", item.title, "e.g. Data Engineer");
    addField("Start Date (YYYY-MM)", "whStart", item.startDate, "e.g. 2024-06");
    const endInp = addField("End Date (YYYY-MM or Present)", "whEnd", item.endDate, "e.g. 2025-05 or Present");
    addField("Location (optional)", "whLocation", item.location, "e.g. Bengaluru, India");

    const curWrap = document.createElement("div");
    curWrap.style.cssText = "display:flex;align-items:flex-end;padding-bottom:8px;";
    const curLbl = document.createElement("label");
    curLbl.className = "inline";
    const curCb = document.createElement("input");
    curCb.type = "checkbox";
    curCb.className = "whCurrent";
    curCb.checked = Boolean(item.current);
    curCb.addEventListener("change", () => {
      if (curCb.checked) endInp.value = "Present";
      else if (/^present$/i.test(endInp.value.trim())) endInp.value = "";
    });
    curLbl.append(curCb, "I currently work here");
    curWrap.appendChild(curLbl);
    topGrid.appendChild(curWrap);

    const sumLbl = document.createElement("label");
    sumLbl.textContent = "Role Summary / Key Responsibilities";
    const sumTa = document.createElement("textarea");
    sumTa.className = "whSummary";
    sumTa.value = item.summary || "";
    sumTa.placeholder = "Factual bullets of what you built/owned in this role...";
    sumLbl.appendChild(sumTa);

    const actions = document.createElement("div");
    actions.className = "row";
    actions.style.marginTop = "4px";
    const mkBtn = (text, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.style.padding = "3px 8px";
      b.addEventListener("click", onClick);
      return b;
    };
    if (idx > 0) {
      actions.appendChild(mkBtn("Move Up", () => {
        const cur = readWorkHistoryFromDom(true);
        [cur[idx - 1], cur[idx]] = [cur[idx], cur[idx - 1]];
        renderWorkHistory(cur);
      }));
    }
    if (idx < items.length - 1) {
      actions.appendChild(mkBtn("Move Down", () => {
        const cur = readWorkHistoryFromDom(true);
        [cur[idx], cur[idx + 1]] = [cur[idx + 1], cur[idx]];
        renderWorkHistory(cur);
      }));
    }
    actions.appendChild(mkBtn("Remove Role", () => {
      const cur = readWorkHistoryFromDom(true);
      cur.splice(idx, 1);
      renderWorkHistory(cur);
    }));

    card.append(topGrid, sumLbl, actions);
    workHistoryListEl.appendChild(card);
  });
}

document.getElementById("addWorkRow").addEventListener("click", () => {
  const cur = readWorkHistoryFromDom(true);
  if (cur.length >= 8) {
    flash("Maximum of 8 roles supported.", true);
    return;
  }
  cur.push({ company: "", title: "", location: "", startDate: "", endDate: "", current: false, summary: "" });
  renderWorkHistory(cur);
});

for (const [key, label] of PROFILE_FIELDS) {
  const wrap = document.createElement("label");
  wrap.textContent = label;
  const input = document.createElement("input");
  input.id = key;
  wrap.appendChild(input);
  grid.appendChild(wrap);
  inputs[key] = input;
}

function flash(msg, isError = false) {
  statusEl.style.color = isError ? "#c00" : "#188038";
  statusEl.textContent = msg;
  setTimeout(() => { if (statusEl.textContent === msg) statusEl.textContent = ""; }, 4000);
}

function csvEscape(val) {
  let s = String(val ?? "");
  if (/^[=+@-]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function refreshDynamic() {
  const { saved = {} } = await chrome.storage.local.get("saved");
  savedCountEl.textContent = String(Object.keys(saved).length);
  renderQaBank(saved);

  const dash = await chrome.runtime.sendMessage({ type: "GET_DASHBOARD" });
  if (dash && !dash.error) {
    queueCountsEl.textContent =
      `Pending: ${dash.pending} | Open tabs: ${dash.open}/${dash.maxOpenTabs} | Applied: ${dash.applied} | Skipped/Closed: ${dash.skipped} | Closed/Later: ${dash.deferred}`;
    scanErrorsEl.textContent = dash.lastScanErrors?.length
      ? `Last scan errors: ${dash.lastScanErrors.join(" | ")}`
      : "";
  }

  const preview = await chrome.runtime.sendMessage({ type: "GET_QUEUE_PREVIEW" });
  queueListEl.textContent = "";
  const items = preview?.items || [];
  if (!items.length) {
    queueListEl.textContent = "No pending jobs in queue.";
  } else {
    for (const job of items) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid #eee";
      const link = document.createElement(isSafeHttpUrl(job.url) ? "a" : "span");
      if (isSafeHttpUrl(job.url)) {
        link.href = job.url;
        link.target = "_blank";
        link.rel = "noopener";
      }
      link.textContent = `[${job.score}] ${job.company} — ${job.title}${job.location ? ` (${job.location})` : ""}`;
      const rm = document.createElement("button");
      rm.textContent = "Remove";
      rm.style.padding = "2px 6px";
      rm.addEventListener("click", async () => {
        await chrome.runtime.sendMessage({ type: "REMOVE_QUEUE_ITEM", url: job.url });
        await refreshDynamic();
      });
      row.append(link, rm);
      queueListEl.appendChild(row);
    }
  }
}

async function load() {
  const { profile = {}, resume, finderConfig = {}, aiConfig = {} } = await chrome.storage.local.get([
    "profile", "resume", "finderConfig", "aiConfig",
  ]);
  for (const [key] of PROFILE_FIELDS) inputs[key].value = profile[key] || "";
  renderWorkHistory(normalizeWorkHistory(profile.workHistory));
  bioEl.value = profile.bio || "";
  resumeNameEl.textContent = resume ? `Saved: ${resume.name}` : "No resume saved";

  const ai = { ...DEFAULT_AI_CONFIG, ...aiConfig };

  if (/^gemini-2\./.test(ai.model)) ai.model = DEFAULT_AI_CONFIG.model;
  document.getElementById("geminiApiKey").value = ai.apiKey || "";
  document.getElementById("geminiModel").value = ai.model || DEFAULT_AI_CONFIG.model;
  document.getElementById("webProvider").value = ai.webProvider || "gemini";
  document.getElementById("autoDraftPerJob").checked = ai.autoDraftPerJob !== false;
  document.getElementById("attachPdfEveryCall").checked = Boolean(ai.attachPdfEveryCall);

  const cfg = { ...DEFAULT_FINDER, ...finderConfig };
  document.getElementById("maxOpenTabs").value = cfg.maxOpenTabs;
  document.getElementById("pollMinutes").value = cfg.pollMinutes;
  document.getElementById("maxYears").value = cfg.maxYears;
  document.getElementById("minSkills").value = cfg.minSkills;
  document.getElementById("boards").value = (cfg.boards || []).join("\n");
  document.getElementById("titles").value = (cfg.titles || []).join(", ");
  document.getElementById("skipTitles").value = (cfg.skipTitles || []).join(", ");
  document.getElementById("locations").value = (cfg.locations || []).join(", ");
  document.getElementById("skills").value = (cfg.skills || DEFAULT_FINDER.skills).join(", ");

  await refreshDynamic();
}

function renderQaBank(saved) {
  qaListEl.textContent = "";
  const entries = Object.entries(saved).sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) {
    qaListEl.textContent = "No custom or learned Q&A entries yet.";
    return;
  }
  for (const [key, val] of entries) {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid #eee";
    const qSpan = document.createElement("span");
    qSpan.style.cssText = "flex:2;word-break:break-word";
    qSpan.textContent = key;
    const ansInput = document.createElement("input");
    ansInput.value = val;
    ansInput.style.cssText = "flex:1;padding:3px 6px";
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save";
    saveBtn.style.padding = "2px 6px";
    saveBtn.addEventListener("click", async () => {
      const nextVal = ansInput.value.trim();
      if (!nextVal) return;
      const { saved: cur = {} } = await chrome.storage.local.get("saved");
      cur[key] = nextVal;
      await chrome.storage.local.set({ saved: cur });
      flash("Q&A updated.");
    });
    const delBtn = document.createElement("button");
    delBtn.textContent = "Delete";
    delBtn.style.padding = "2px 6px";
    delBtn.addEventListener("click", async () => {
      const { saved: cur = {} } = await chrome.storage.local.get("saved");
      delete cur[key];
      await chrome.storage.local.set({ saved: cur });
      flash("Q&A deleted.");
      await refreshDynamic();
    });
    row.append(qSpan, ansInput, saveBtn, delBtn);
    qaListEl.appendChild(row);
  }
}

document.getElementById("addQa").addEventListener("click", async () => {
  const qEl = document.getElementById("qaQuestion");
  const aEl = document.getElementById("qaAnswer");
  const key = cleanKey(qEl.value);
  const val = aEl.value.trim();
  if (!key || !val) {
    flash("Enter both a question and an answer.", true);
    return;
  }
  const { saved = {} } = await chrome.storage.local.get("saved");
  saved[key] = val;
  await chrome.storage.local.set({ saved });
  qEl.value = "";
  aEl.value = "";
  flash("Q&A added.");
  await refreshDynamic();
});

document.getElementById("saveAi").addEventListener("click", async () => {
  const aiConfig = {
    apiKey: document.getElementById("geminiApiKey").value.trim(),
    model: document.getElementById("geminiModel").value,
    webProvider: document.getElementById("webProvider").value,
    autoDraftPerJob: document.getElementById("autoDraftPerJob").checked,
    attachPdfEveryCall: document.getElementById("attachPdfEveryCall").checked,
  };
  await chrome.storage.local.set({ aiConfig });
  flash(aiConfig.apiKey ? "AI settings saved (Gemini auto-draft & cross-check active)." : "AI settings saved (web-chat fallback).");
});

document.getElementById("testGemini").addEventListener("click", async () => {
  const apiKey = document.getElementById("geminiApiKey").value.trim();
  const model = document.getElementById("geminiModel").value;
  flash("Testing Gemini API key...");
  const res = await chrome.runtime.sendMessage({ type: "TEST_GEMINI_KEY", apiKey, model });
  if (res?.ok) flash(`Gemini key verified (${res.model}).`);
  else flash(res?.error || "Gemini key test failed.", true);
});

document.getElementById("extractFromPdf").addEventListener("click", async () => {
  flash("Reading Resume PDF with Gemini...");
  const res = await chrome.runtime.sendMessage({ type: "EXTRACT_RESUME_SUMMARY" });
  if (!res || res.error) {
    flash(res?.error || "Failed to extract from PDF.", true);
    return;
  }
  if (res.bio !== null && res.bio !== undefined && String(res.bio).trim()) {
    bioEl.value = String(res.bio).trim();
  }
  for (const [key] of PROFILE_FIELDS) {
    const rawVal = res[key];
    if (!inputs[key].value.trim() && rawVal !== null && rawVal !== undefined && String(rawVal).trim()) {
      const strVal = String(rawVal).trim();
      inputs[key].value = ["linkedin", "github", "portfolio"].includes(key)
        ? normalizeUrlField(strVal)
        : strVal;
    }
  }
  const existingWork = readWorkHistoryFromDom(false);
  if (!existingWork.length && Array.isArray(res.workHistory) && res.workHistory.length) {
    renderWorkHistory(normalizeWorkHistory(res.workHistory));
  }
  flash("Extracted from PDF — verify fields & work history, then click Save Profile.");
});

document.getElementById("save").addEventListener("click", async () => {
  const profile = {
    bio: bioEl.value.trim(),
    workHistory: readWorkHistoryFromDom(false),
  };
  for (const [key] of PROFILE_FIELDS) {
    const val = inputs[key].value.trim();
    profile[key] = ["linkedin", "github", "portfolio"].includes(key) ? normalizeUrlField(val) : val;
  }
  try {
    await chrome.storage.local.set({ profile });
    for (const key of ["linkedin", "github", "portfolio"]) inputs[key].value = profile[key];
    renderWorkHistory(profile.workHistory);
    flash("Profile & work history saved.");
  } catch (err) {
    flash(`Save failed: ${err.message}`, true);
  }
});

document.getElementById("saveFinder").addEventListener("click", async () => {
  const splitComma = (id) => document.getElementById(id).value.split(",").map((s) => s.trim()).filter(Boolean);
  const boards = document.getElementById("boards").value.split("\n").map((s) => s.trim()).filter(Boolean);
  const rawMaxYears = parseInt(document.getElementById("maxYears").value, 10);
  const rawMinSkills = parseInt(document.getElementById("minSkills").value, 10);
  const rawMaxTabs = parseInt(document.getElementById("maxOpenTabs").value, 10);
  const rawPoll = parseInt(document.getElementById("pollMinutes").value, 10);
  const skills = splitComma("skills").map((s) => s.toLowerCase());
  const finderConfig = {
    boards,
    titles: splitComma("titles"),
    skipTitles: splitComma("skipTitles"),
    locations: splitComma("locations"),
    skills: skills.length ? skills : DEFAULT_FINDER.skills,
    maxYears: Number.isNaN(rawMaxYears) ? DEFAULT_FINDER.maxYears : Math.max(0, rawMaxYears),
    minSkills: Number.isNaN(rawMinSkills) ? DEFAULT_FINDER.minSkills : Math.max(1, rawMinSkills),
    maxOpenTabs: Number.isNaN(rawMaxTabs) ? DEFAULT_FINDER.maxOpenTabs : Math.max(1, Math.min(10, rawMaxTabs)),
    pollMinutes: Number.isNaN(rawPoll) || rawPoll <= 0 ? 0 : Math.max(15, rawPoll),
  };
  await chrome.storage.local.set({ finderConfig });
  await chrome.runtime.sendMessage({ type: "SYNC_ALARMS" });
  flash("Finder & queue settings saved.");
  await refreshDynamic();
});

document.getElementById("scanNow").addEventListener("click", async () => {
  flash("Scanning boards...");
  const res = await chrome.runtime.sendMessage({ type: "SCAN_NOW" });
  flash(res?.summary || "Scan complete.", Boolean(res?.errors || res?.error));
  await refreshDynamic();
});

document.getElementById("addManual").addEventListener("click", async () => {
  const el = document.getElementById("manualUrls");
  const urls = el.value.split("\n").map((s) => s.trim()).filter(Boolean);
  const res = await chrome.runtime.sendMessage({ type: "ADD_MANUAL_URLS", urls });
  el.value = "";
  flash(`Added ${res?.added || 0} URLs to queue.`);
  await refreshDynamic();
});

document.getElementById("requeueDeferred").addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: "REQUEUE_DEFERRED" });
  flash(`Restored ${res?.restored || 0} tabs to queue.`);
  await refreshDynamic();
});

document.getElementById("exportAppliedCsv").addEventListener("click", async () => {
  const { queueState = {} } = await chrome.storage.local.get("queueState");
  const rows = queueState.done || [];
  const header = ["status", "score", "company", "title", "location", "url", "skills", "finishedAt"];
  const csv = [
    header.join(","),
    ...rows.map((r) => header.map((k) => csvEscape(k === "finishedAt" && r[k] ? new Date(r[k]).toISOString() : r[k])).join(",")),
  ].join("\n");
  downloadFile(csv, "applied_jobs.csv", "text/csv");
});

document.getElementById("exportPendingCsv").addEventListener("click", async () => {
  const { queueState = {} } = await chrome.storage.local.get("queueState");
  const rows = queueState.queue || [];
  const header = ["score", "company", "title", "location", "url", "skills"];
  const csv = [
    header.join(","),
    ...rows.map((r) => header.map((k) => csvEscape(r[k])).join(",")),
  ].join("\n");
  downloadFile(csv, "pending_jobs.csv", "text/csv");
});

document.getElementById("resume").addEventListener("change", (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  if (file.size > MAX_RESUME_BYTES) {
    flash("Resume PDF exceeds 5 MB limit; compress it first.", true);
    ev.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      await chrome.storage.local.set({ resume: { name: file.name, data: reader.result } });
      resumeNameEl.textContent = `Saved: ${file.name}`;
      flash("Resume saved.");
    } catch (err) {
      flash(`Storage failed: ${err.message}`, true);
    }
  };
  reader.readAsDataURL(file);
});

document.getElementById("clearQueue").addEventListener("click", async () => {
  if (!confirm("Clear all pending jobs from the queue?")) return;
  await chrome.runtime.sendMessage({ type: "CLEAR_QUEUE" });
  flash("Pending queue cleared.");
  await refreshDynamic();
});

document.getElementById("clearSaved").addEventListener("click", async () => {
  if (!confirm("Delete all custom & learned Q&A entries?")) return;
  await chrome.storage.local.set({ saved: {} });
  savedCountEl.textContent = "0";
  renderQaBank({});
  flash("All Q&A entries cleared.");
});

// Intentionally excludes aiConfig (API key) from JSON exports to prevent accidental credential leaks.
document.getElementById("exportJson").addEventListener("click", async () => {
  const data = await chrome.storage.local.get(["profile", "saved", "finderConfig"]);
  downloadFile(JSON.stringify(data, null, 2), "job-helper-backup.json", "application/json");
});

const importFile = document.getElementById("importFile");
document.getElementById("importBtn").addEventListener("click", () => importFile.click());
importFile.addEventListener("change", async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!isPlainObject(parsed)) throw new Error("Root JSON must be an object.");

    if (isPlainObject(parsed.profile)) {
      const normalizedProfile = {
        ...parsed.profile,
        workHistory: normalizeWorkHistory(parsed.profile.workHistory),
      };
      for (const urlKey of ["linkedin", "github", "portfolio"]) {
        if (typeof normalizedProfile[urlKey] === "string") {
          normalizedProfile[urlKey] = normalizeUrlField(normalizedProfile[urlKey]);
        }
      }
      await chrome.storage.local.set({ profile: normalizedProfile });
    }

    if (isPlainObject(parsed.saved)) {
      const normalizedSaved = {};
      for (const [k, v] of Object.entries(parsed.saved)) {
        const cleanK = cleanKey(k);
        const cleanV = String(v ?? "").trim();
        if (cleanK && cleanV) normalizedSaved[cleanK] = cleanV;
      }
      await chrome.storage.local.set({ saved: normalizedSaved });
    }

    if (isPlainObject(parsed.finderConfig)) {
      const { finderConfig: existing = {} } = await chrome.storage.local.get("finderConfig");
      const merged = { ...DEFAULT_FINDER, ...existing, ...parsed.finderConfig };
      if (!Array.isArray(merged.boards)) merged.boards = [];
      if (!Array.isArray(merged.titles)) merged.titles = DEFAULT_FINDER.titles;
      if (!Array.isArray(merged.skipTitles)) merged.skipTitles = DEFAULT_FINDER.skipTitles;
      if (!Array.isArray(merged.locations)) merged.locations = DEFAULT_FINDER.locations;
      if (!Array.isArray(merged.skills) || !merged.skills.length) merged.skills = DEFAULT_FINDER.skills;
      await chrome.storage.local.set({ finderConfig: merged });
      await chrome.runtime.sendMessage({ type: "SYNC_ALARMS" });
    }

    await load();
    flash("Imported.");
  } catch {
    flash("Invalid JSON file.", true);
  } finally {
    importFile.value = "";
  }
});

load();
