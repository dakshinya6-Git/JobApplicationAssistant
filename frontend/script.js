 /* =============================================
   JOBAI — Multi-mode AI Job Assistant
   Backend: Flask on http://127.0.0.1:5000
   ============================================= */

const BASE = "http://127.0.0.1:5000";

// ── State ───────────────────────────────────────────
let currentMode = "analyze";
let lastRawOutput = "";

// ── DOM ─────────────────────────────────────────────
const tabs          = document.querySelectorAll(".tab");
const panelSingle   = document.getElementById("panel-single");
const panelMatch    = document.getElementById("panel-match");
const panelUpload   = document.getElementById("panel-upload");

const mainInput     = document.getElementById("mainInput");
const inputLabel    = document.getElementById("inputLabel");
const charCount     = document.getElementById("charCount");
const runBtn        = document.getElementById("runBtn");
const clearBtn      = document.getElementById("clearBtn");

const jobInput      = document.getElementById("jobInput");
const resumeInput   = document.getElementById("resumeInput");
const charCountJob  = document.getElementById("charCountJob");
const charCountResume = document.getElementById("charCountResume");
const matchBtn      = document.getElementById("matchBtn");
const clearMatchBtn = document.getElementById("clearMatchBtn");

const fileInput     = document.getElementById("fileInput");
const browseBtn     = document.getElementById("browseBtn");
const uploadZone    = document.getElementById("uploadZone");
const uploadSuccess = document.getElementById("uploadSuccess");
const fileName      = document.getElementById("fileName");
const extractedText = document.getElementById("extractedText");
const useResumeBtn  = document.getElementById("useResumeBtn");

const outputPanel   = document.getElementById("outputPanel");
const outputBody    = document.getElementById("outputBody");
const outputLabel   = document.getElementById("outputLabel");
const copyBtn       = document.getElementById("copyBtn");
const toast         = document.getElementById("toast");

// ── Tab Switching ────────────────────────────────────
tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    currentMode = tab.dataset.mode;
    switchPanel(currentMode);
    resetOutput();
  });
});

function switchPanel(mode) {
  panelSingle.classList.add("hidden");
  panelMatch.classList.add("hidden");
  panelUpload.classList.add("hidden");

  if (mode === "analyze") {
    panelSingle.classList.remove("hidden");
    inputLabel.textContent = "Job Description";
    mainInput.placeholder  = "Paste your job description here…";
    runBtn.querySelector(".btn-text").textContent = "Analyze";
  } else if (mode === "resume-tips") {
    panelSingle.classList.remove("hidden");
    inputLabel.textContent = "Your Resume";
    mainInput.placeholder  = "Paste your resume text here…";
    runBtn.querySelector(".btn-text").textContent = "Get Tips";
  } else if (mode === "match-score") {
    panelMatch.classList.remove("hidden");
  } else if (mode === "upload") {
    panelUpload.classList.remove("hidden");
  }
}

// ── Char Counters ────────────────────────────────────
mainInput.addEventListener("input", () => updateCount(mainInput, charCount));
jobInput.addEventListener("input",  () => updateCount(jobInput, charCountJob));
resumeInput.addEventListener("input", () => updateCount(resumeInput, charCountResume));

function updateCount(el, counter) {
  const n = el.value.length;
  counter.textContent = `${n.toLocaleString()} chars`;
  counter.classList.toggle("active", n > 0);
}

// ── Clear ────────────────────────────────────────────
clearBtn.addEventListener("click", () => {
  mainInput.value = "";
  updateCount(mainInput, charCount);
  resetOutput();
  mainInput.focus();
});

clearMatchBtn.addEventListener("click", () => {
  jobInput.value = "";
  resumeInput.value = "";
  updateCount(jobInput, charCountJob);
  updateCount(resumeInput, charCountResume);
  resetOutput();
});

// ── Keyboard shortcut ────────────────────────────────
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    if (currentMode === "match-score") matchBtn.click();
    else runBtn.click();
  }
});

// ── Run Button ───────────────────────────────────────
runBtn.addEventListener("click", () => {
  if (currentMode === "analyze")      runAnalyze();
  else if (currentMode === "resume-tips") runResumeTips();
});

matchBtn.addEventListener("click", runMatchScore);

// ── FEATURE 1: Analyze Job ───────────────────────────
async function runAnalyze() {
  const text = mainInput.value.trim();
  if (!text) { showToast("Paste a job description first."); return; }

  setLoading(runBtn, true, "Analyzing…");
  showOutputLoading("Analyzing job description…");

  try {
    const res  = await fetch(`${BASE}/compress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    renderTextResult(data, "Job Analysis");
  } catch (err) {
    renderError(err.message);
  } finally {
    setLoading(runBtn, false, "Analyze");
  }
}

// ── FEATURE 2: Resume Tips ───────────────────────────
async function runResumeTips() {
  const text = mainInput.value.trim();
  if (!text) { showToast("Paste your resume first."); return; }

  setLoading(runBtn, true, "Generating tips…");
  showOutputLoading("Generating resume tips…");

  try {
    const res  = await fetch(`${BASE}/resume-tips`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    renderTextResult(data, "Resume Tips");
  } catch (err) {
    renderError(err.message);
  } finally {
    setLoading(runBtn, false, "Get Tips");
  }
}

// ── FEATURE 3: ATS Match Score ───────────────────────
async function runMatchScore() {
  const job    = jobInput.value.trim();
  const resume = resumeInput.value.trim();

  if (!job)    { showToast("Paste a job description."); return; }
  if (!resume) { showToast("Paste your resume text."); return; }

  setLoading(matchBtn, true, "Calculating…");
  showOutputLoading("Calculating ATS match score…");

  try {
    const res  = await fetch(`${BASE}/match-score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job, resume })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    renderScoreResult(data);
  } catch (err) {
    renderError(err.message);
  } finally {
    setLoading(matchBtn, false, "Calculate Score");
  }
}

// ── FEATURE 4: PDF Upload ────────────────────────────
browseBtn.addEventListener("click", () => fileInput.click());
uploadZone.addEventListener("click", (e) => {
  if (e.target !== browseBtn) fileInput.click();
});

// Drag & drop
uploadZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadZone.classList.add("drag-over");
});
uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("drag-over"));
uploadZone.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadZone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file?.type === "application/pdf") handlePDFUpload(file);
  else showToast("Please drop a PDF file.");
});

fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) handlePDFUpload(fileInput.files[0]);
});

async function handlePDFUpload(file) {
  showToast("Uploading and parsing PDF…");

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res  = await fetch(`${BASE}/upload-resume`, {
      method: "POST",
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Upload failed");

    const text = data.resume_text || "";
    fileName.textContent    = `${file.name} uploaded`;
    extractedText.value     = text;
    uploadSuccess.classList.remove("hidden");
    uploadZone.style.display = "none";
    showToast("PDF parsed successfully!");
  } catch (err) {
    showToast("Upload failed: " + err.message);
  }
}

// Use extracted text for resume tips
useResumeBtn.addEventListener("click", () => {
  const text = extractedText.value.trim();
  if (!text) { showToast("No text extracted."); return; }

  // Switch to resume-tips tab
  tabs.forEach(t => t.classList.remove("active"));
  document.querySelector('[data-mode="resume-tips"]').classList.add("active");
  currentMode = "resume-tips";
  switchPanel("resume-tips");
  mainInput.value = text;
  updateCount(mainInput, charCount);
  showToast("Resume loaded. Click 'Get Tips'!");
});

// ── Render Helpers ───────────────────────────────────

// Parse the ScaleDown API response and render structured output
function renderTextResult(data, label) {
  outputLabel.textContent = label;
  outputPanel.classList.add("visible");

  // Pull the main content from compressed_response (primary) or full_response
  const mainContent = data.compressed_response || data.full_response || "";
  lastRawOutput = mainContent;

  // Parse markdown-style bold headers (**Header:**) into sections
  const sections = parseMarkdownSections(mainContent);

  // Stats from comparison object
  const stats = data.comparison || null;

  // Build stats bar HTML if available
  const statsHTML = stats ? `
    <div class="stats-bar">
      <div class="stat-item">
        <span class="stat-value">${stats.tokens ?? "—"}</span>
        <span class="stat-label">Tokens Used</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item">
        <span class="stat-value">${stats.time_saved ? stats.time_saved.toFixed(2) + "s" : "—"}</span>
        <span class="stat-label">Time Saved</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item">
        <span class="stat-value">${stats.time_savings_percentage ? stats.time_savings_percentage.toFixed(1) + "%" : "—"}</span>
        <span class="stat-label">Faster</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item">
        <span class="stat-value">${stats.carbon_saved ? stats.carbon_saved.toFixed(4) + "g" : "—"}</span>
        <span class="stat-label">CO₂ Saved</span>
      </div>
    </div>` : "";

  // Build content HTML
  let contentHTML = "";
  if (sections && sections.length > 0) {
    contentHTML = sections.map(({ title, items, prose }) => `
      <div class="result-section">
        <div class="section-title">${esc(title)}</div>
        <div class="section-body">
          ${items.length > 0
            ? `<ul class="result-list">${items.map(i => `<li>${highlightKeywords(esc(i))}</li>`).join("")}</ul>`
            : `<p class="result-prose">${highlightKeywords(esc(prose))}</p>`
          }
        </div>
      </div>`).join("");
  } else {
    contentHTML = `<div class="result-text">${highlightKeywords(esc(mainContent))}</div>`;
  }

  outputBody.innerHTML = statsHTML + contentHTML;
}

function renderScoreResult(data) {
  outputLabel.textContent = "ATS Match Score";
  outputPanel.classList.add("visible");

  const score   = Math.min(100, Math.round(data.score || 0));
  const matched = (data.matched_keywords || []).slice(0, 40);
  const missed  = (data.missing_keywords || []).slice(0, 20);

  // Circumference = 2π × 54 ≈ 339
  const offset = 339 - (339 * score / 100);
  const scoreLabel = score >= 70 ? "Strong Match" : score >= 40 ? "Moderate Match" : "Needs Work";
  const scoreColor = score >= 70 ? "#00e5a0" : score >= 40 ? "#ffd166" : "#ff5f6d";

  lastRawOutput = `ATS Match Score: ${score}%\nMatched: ${matched.join(", ")}`;

  outputBody.innerHTML = `
    <div class="score-display">
      <div class="score-ring">
        <svg viewBox="0 0 120 120" width="120" height="120">
          <circle class="score-track" cx="60" cy="60" r="54"/>
          <circle class="score-fill" cx="60" cy="60" r="54" id="scoreFill"
            style="stroke:${scoreColor}; stroke-dashoffset:${offset}"/>
        </svg>
        <div class="score-number">
          <span class="score-value" style="color:${scoreColor}">${score}</span>
          <span class="score-pct">%</span>
        </div>
      </div>
      <div class="score-label">${scoreLabel}</div>
      <div class="score-sublabel">${matched.length} of ${matched.length + (missed.length || 0)} keywords matched</div>
    </div>

    ${matched.length ? `
    <div class="result-section">
      <div class="section-title">Matched Keywords</div>
      <div class="keywords-grid">
        ${matched.map(k => `<span class="kw-tag">${esc(k)}</span>`).join("")}
      </div>
    </div>` : ""}

    ${missed.length ? `
    <div class="result-section">
      <div class="section-title">Missing Keywords</div>
      <div class="keywords-grid">
        ${missed.map(k => `<span class="kw-tag miss">${esc(k)}</span>`).join("")}
      </div>
    </div>` : ""}`;

  // Animate ring
  setTimeout(() => {
    const fill = document.getElementById("scoreFill");
    if (fill) fill.style.strokeDashoffset = offset;
  }, 100);
}

function renderError(msg) {
  outputPanel.classList.add("visible");
  outputBody.innerHTML = `
    <div class="error-box">
      <span>✕</span>
      <span>${esc(msg)}</span>
    </div>`;
}

function showOutputLoading(msg) {
  outputPanel.classList.add("visible");
  outputBody.innerHTML = `
    <div class="empty-state">
      <div class="empty-glyph" style="animation:spin 1.2s linear infinite;">◈</div>
      <p>${msg}</p>
    </div>`;
}

function resetOutput() {
  outputPanel.classList.remove("visible");
  lastRawOutput = "";
  setTimeout(() => {
    outputBody.innerHTML = `
      <div class="empty-state">
        <div class="empty-glyph">◈</div>
        <p>Results appear here</p>
      </div>`;
    outputLabel.textContent = "Output";
  }, 300);
}

// ── Markdown Section Parser ──────────────────────────
// Handles the ScaleDown API format: **Section Title:** followed by
// numbered items like "1. **Item** - description" or bullet "- item"
function parseMarkdownSections(text) {
  if (!text) return null;

  const sections = [];
  let cur = null;

  // Match **Bold Header:** or **Bold Header** at start of line
  const headerRe = /^\*\*([^*]+?)\*\*:?\s*$/;
  // Match numbered: "1. **Title** - desc" or "1. text"
  const numberedRe = /^\d+\.\s+\*?\*?([^*\n]+?)\*?\*?\s*[-–]?\s*(.*)$/;
  // Match bullet: "- text" or "* text"
  const bulletRe = /^[-*•]\s+(.+)$/;

  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const hMatch = trimmed.match(headerRe);
    if (hMatch) {
      if (cur) sections.push(cur);
      cur = { title: hMatch[1].trim(), items: [], prose: "" };
      continue;
    }

    if (cur) {
      const nMatch = trimmed.match(numberedRe);
      const bMatch = trimmed.match(bulletRe);

      if (nMatch) {
        const label = nMatch[1].trim();
        const desc  = nMatch[2].trim();
        cur.items.push(desc ? `${label} — ${desc}` : label);
      } else if (bMatch) {
        cur.items.push(bMatch[1].trim());
      } else {
        cur.prose += (cur.prose ? " " : "") + trimmed;
      }
    }
  }

  if (cur) sections.push(cur);
  return sections.filter(s => s.items.length || s.prose).length ? sections : null;
}

// ── Keyword highlighter ──────────────────────────────
const KEYWORDS = [
  "python","javascript","typescript","react","vue","angular","node","sql","nosql",
  "aws","gcp","azure","docker","kubernetes","git","api","rest","graphql",
  "machine learning","deep learning","nlp","llm","agile","scrum","ci/cd",
  "senior","junior","mid-level","lead","full-stack","frontend","backend","devops",
  "data","cloud","microservices","tensorflow","pytorch","java","golang","rust"
];

function highlightKeywords(text) {
  return KEYWORDS.reduce((t, w) =>
    t.replace(new RegExp(`\\b(${escRe(w)})\\b`, "gi"), '<span class="kw">$1</span>'), text);
}

// ── Copy ─────────────────────────────────────────────
copyBtn.addEventListener("click", async () => {
  const text = lastRawOutput || outputBody.innerText;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
    setTimeout(() => {
      copyBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
    }, 2000);
  } catch { showToast("Copy failed."); }
});

// ── Utilities ────────────────────────────────────────
function setLoading(btn, on, label) {
  btn.disabled = on;
  btn.classList.toggle("loading", on);
  btn.querySelector(".btn-text").textContent = label;
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function esc(s) {
  return String(s)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }