const statusEl = document.getElementById("status");
const toggleBtn = document.getElementById("toggleQueue");
let isRunning = false;

function setStatus(msg, isError = false) {
  statusEl.style.color = isError ? "#c00" : "#188038";
  statusEl.textContent = msg;
}

async function refresh() {
  const d = await chrome.runtime.sendMessage({ type: "GET_DASHBOARD" });
  if (!d || d.error) return;
  isRunning = Boolean(d.running);
  document.getElementById("pending").textContent = d.pending;
  document.getElementById("open").textContent = `${d.open}/${d.maxOpenTabs}`;
  document.getElementById("applied").textContent = d.applied;
  document.getElementById("deferred").textContent = d.deferred;
  document.getElementById("scanSummary").textContent = `Last scan: ${d.lastScanSummary || "Never"}`;
  toggleBtn.textContent = isRunning ? "Pause Rolling Queue" : "Start Rolling Queue";
  toggleBtn.className = isRunning ? "stop" : "primary";
}

toggleBtn.addEventListener("click", async () => {
  const res = await chrome.runtime.sendMessage({ type: isRunning ? "PAUSE_QUEUE" : "START_QUEUE" });
  if (res?.error) setStatus(`Error: ${res.error}`, true);
  else if (isRunning) setStatus("Queue paused.");
  else if (res?.empty) setStatus("Queue empty — scan boards or add URLs first.");
  else setStatus("Queue started — opening tabs...");
  await refresh();
});

document.getElementById("scanNow").addEventListener("click", async () => {
  setStatus("Scanning boards...");
  const res = await chrome.runtime.sendMessage({ type: "SCAN_NOW" });
  if (res?.error) setStatus(`Error: ${res.error}`, true);
  else setStatus(res?.summary || "Scan complete.", Boolean(res?.errors));
  await refresh();
});

async function triggerFillOnCurrentTab(skipAi = false) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  const label = skipAi ? "Offline (No AI) Auto-Fill started." : "Auto-Fill started on current tab.";
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: "TRIGGER_FILL", skipAi });
    setStatus(res?.ok ? label : "No fillable form detected on this tab.", !res?.ok);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ["content.js"],
      });
      const res = await chrome.tabs.sendMessage(tab.id, { type: "TRIGGER_FILL", skipAi });
      setStatus(res?.ok ? label : "No fillable form detected on this tab.", !res?.ok);
    } catch {
      setStatus("Open a web application form (not chrome://, LinkedIn, or Naukri).", true);
    }
  }
}

document.getElementById("fill").addEventListener("click", () => triggerFillOnCurrentTab(false));
document.getElementById("fillOffline").addEventListener("click", () => triggerFillOnCurrentTab(true));

document.getElementById("options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.queueState || changes.finderConfig) refresh();
});

refresh();
