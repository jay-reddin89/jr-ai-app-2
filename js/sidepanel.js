
Symbols
‎STORAGE_KEY‎
4 ReferencesSearch

‎In this file‎
const STORAGE_KEY = "ai_providers";
  const data = await chrome.storage.local.get(STORAGE_KEY);
  providers = data[STORAGE_KEY] || [];
  await chrome.storage.local.set({ [STORAGE_KEY]: providers });
Skip to content
jr-ai-sidebar
Repository navigation
Code
Issues
Pull requests
jr-ai-sidebar/js
/sidepanel.js
builderio-bot
builderio-bot
24 minutes ago
513 lines (441 loc) · 15.3 KB

Code

Blame
// ============================================================
// AI Chat Sidebar – Main Logic
// ============================================================

const STORAGE_KEY = "ai_providers";
const HISTORY_KEY = "chat_histories";

let providers = [];
let currentMode = "chat";
let chatHistory = [];          // for single / code / multi
let compareHistoryA = [];
let compareHistoryB = [];
let editingProviderId = null;

// ---------- DOM refs ----------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const modelSelect = $("#model-select");
const chatMessages = $("#chat-messages");
const userInput = $("#user-input");
const btnClearChat = $("#btn-clear-chat");
const btnSend = $("#btn-send");

const compareModelA = $("#compare-model-a");
const compareModelB = $("#compare-model-b");
const compareMessagesA = $("#compare-messages-a");
const compareMessagesB = $("#compare-messages-b");
const compareInput = $("#compare-input");
const btnSendCompare = $("#btn-send-compare");

const settingsPanel = $("#settings-panel");
const providersList = $("#providers-list");
const fetchStatus = $("#fetch-status");
const availableModels = $("#available-models");

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", async () => {
  await loadProviders();
  populateModelSelects();
  renderProvidersList();
  bindEvents();
  addSystemMessage(chatMessages, "Select a model and start chatting. Configure providers in Settings ⚙");
});

// ---------- Storage ----------
async function loadProviders() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  providers = data[STORAGE_KEY] || [];
}

async function saveProviders() {
  await chrome.storage.local.set({ [STORAGE_KEY]: providers });
}

// ---------- UI Helpers ----------
function populateModelSelects() {
  const selects = [modelSelect, compareModelA, compareModelB];
  selects.forEach((sel) => {
    const current = sel.value;
    sel.innerHTML = `<option value="">Select a model…</option>`;
    providers.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} · ${p.model}`;
      sel.appendChild(opt);
    });
    if (current) sel.value = current;
  });
}

function addMessage(container, role, text, modelTag = null) {
  const div = document.createElement("div");
  div.className = `message ${role}`;
  if (modelTag) {
    const tag = document.createElement("span");
    tag.className = "model-tag";
    tag.textContent = modelTag;
    div.appendChild(tag);
  }
  // simple markdown-ish code blocks
  const formatted = formatText(text);
  div.insertAdjacentHTML("beforeend", formatted);
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function addSystemMessage(container, text) {
  addMessage(container, "system", text);
}

function showTyping(container) {
  const div = document.createElement("div");
  div.className = "message ai typing-indicator";
  div.innerHTML = `<div class="typing"><span></span><span></span><span></span></div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

function formatText(text) {
  // Escape HTML then restore basic code blocks & inline code
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // ```code```
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });
  // `inline`
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  // newlines
  html = html.replace(/\n/g, "<br>");
  return html;
}

// ---------- Events ----------
function bindEvents() {
  // Mode tabs
  $$(".mode-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".mode-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      currentMode = tab.dataset.mode;

      // Switch views
      $("#view-chat").classList.toggle("active", currentMode !== "compare");
      $("#view-compare").classList.toggle("active", currentMode === "compare");

      // Clear & set placeholder for code mode
      if (currentMode === "code") {
        userInput.placeholder = "Describe the code you need…";
      } else if (currentMode === "multi") {
        userInput.placeholder = "Message will be sent to ALL configured models…";
      } else {
        userInput.placeholder = "Type your message…";
      }
    });
  });

  // Send single / multi / code
  btnClearChat.addEventListener("click", clearChat);
  btnSend.addEventListener("click", handleSend);
  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Compare send
  btnSendCompare.addEventListener("click", handleCompareSend);
  compareInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleCompareSend();
    }
  });

  // Settings
  $("#btn-settings").addEventListener("click", () => {
    settingsPanel.classList.remove("hidden");
    renderProvidersList();
  });
  $("#btn-close-settings").addEventListener("click", () => {
    settingsPanel.classList.add("hidden");
    clearProviderForm();
  });

  $("#btn-save-provider").addEventListener("click", saveProvider);
  $("#btn-fetch-models").addEventListener("click", fetchModels);
}

// ---------- Chat Logic ----------
async function clearChat() {
  chatHistory = [];
  compareHistoryA = [];
  compareHistoryB = [];
  chatMessages.innerHTML = "";
  compareMessagesA.innerHTML = "";
  compareMessagesB.innerHTML = "";
  userInput.value = "";
  compareInput.value = "";
  await chrome.storage.local.remove(HISTORY_KEY);
}

async function handleSend() {
  const text = userInput.value.trim();
  if (!text) return;

  if (currentMode === "multi") {
    await handleMultiSend(text);
  } else {
    await handleSingleSend(text);
  }
}

async function handleSingleSend(text) {
  const providerId = modelSelect.value;
  if (!providerId) {
    addSystemMessage(chatMessages, "Please select a model first.");
    return;
  }
  const provider = providers.find((p) => p.id === providerId);
  if (!provider) return;

  userInput.value = "";
  addMessage(chatMessages, "user", text);
  chatHistory.push({ role: "user", content: text });

  // System prompt tweak for code mode
  const messages = [...chatHistory];
  if (currentMode === "code") {
    messages.unshift({
      role: "system",
      content: "You are an expert programmer. Respond with clean, well-commented code and brief explanations. Prefer complete, runnable examples."
    });
  }

  const typingEl = showTyping(chatMessages);
  btnSend.disabled = true;

  try {
    const reply = await callProvider(provider, messages);
    typingEl.remove();
    addMessage(chatMessages, "ai", reply, `${provider.name} · ${provider.model}`);
    chatHistory.push({ role: "assistant", content: reply });
  } catch (err) {
    typingEl.remove();
    addSystemMessage(chatMessages, `Error: ${err.message}`);
  } finally {
    btnSend.disabled = false;
  }
}

async function handleMultiSend(text) {
  if (providers.length === 0) {
    addSystemMessage(chatMessages, "No providers configured. Open Settings to add some.");
    return;
  }

  userInput.value = "";
  addMessage(chatMessages, "user", text);

  btnSend.disabled = true;
  const typingEl = showTyping(chatMessages);

  const results = await Promise.allSettled(
    providers.map(async (p) => {
      const msgs = [
        { role: "user", content: text }
      ];
      const reply = await callProvider(p, msgs);
      return { provider: p, reply };
    })
  );

  typingEl.remove();

  results.forEach((r) => {
    if (r.status === "fulfilled") {
      const { provider, reply } = r.value;
      addMessage(chatMessages, "ai", reply, `${provider.name} · ${provider.model}`);
    } else {
      addSystemMessage(chatMessages, `One model failed: ${r.reason?.message || "unknown error"}`);
    }
  });

  btnSend.disabled = false;
}

async function handleCompareSend() {
  const text = compareInput.value.trim();
  if (!text) return;

  const idA = compareModelA.value;
  const idB = compareModelB.value;
  if (!idA || !idB) {
    addSystemMessage(compareMessagesA, "Select both models.");
    return;
  }

  const provA = providers.find((p) => p.id === idA);
  const provB = providers.find((p) => p.id === idB);
  if (!provA || !provB) return;

  compareInput.value = "";
  addMessage(compareMessagesA, "user", text);
  addMessage(compareMessagesB, "user", text);

  compareHistoryA.push({ role: "user", content: text });
  compareHistoryB.push({ role: "user", content: text });

  btnSendCompare.disabled = true;
  const typingA = showTyping(compareMessagesA);
  const typingB = showTyping(compareMessagesB);

  try {
    const [replyA, replyB] = await Promise.all([
      callProvider(provA, compareHistoryA),
      callProvider(provB, compareHistoryB)
    ]);

    typingA.remove();
    typingB.remove();

    addMessage(compareMessagesA, "ai", replyA, `${provA.name} · ${provA.model}`);
    addMessage(compareMessagesB, "ai", replyB, `${provB.name} · ${provB.model}`);

    compareHistoryA.push({ role: "assistant", content: replyA });
    compareHistoryB.push({ role: "assistant", content: replyB });
  } catch (err) {
    typingA.remove();
    typingB.remove();
    addSystemMessage(compareMessagesA, `Error: ${err.message}`);
  } finally {
    btnSendCompare.disabled = false;
  }
}

// ---------- API Call (OpenAI-compatible) ----------
async function callProvider(provider, messages) {
  const url = provider.baseUrl.replace(/\/$/, "") + "/chat/completions";

  const body = {
    model: provider.model,
    messages: messages,
    temperature: 0.7,
    stream: false
  };

  const headers = {
    "Content-Type": "application/json"
  };
  if (provider.apiKey) {
    headers["Authorization"] = `Bearer ${provider.apiKey}`;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}${errText ? " – " + errText.slice(0, 120) : ""}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from model");
  return content;
}

// ---------- Settings: Providers ----------
function renderProvidersList() {
  providersList.innerHTML = "";
  if (providers.length === 0) {
    providersList.innerHTML = `<p class="hint">No providers yet. Add one below.</p>`;
    return;
  }
  providers.forEach((p) => {
    const card = document.createElement("div");
    card.className = "provider-card";
    card.innerHTML = `
      <div class="provider-info">
        <strong>${escapeHtml(p.name)}</strong>
        <span>${escapeHtml(p.model)} · ${escapeHtml(p.baseUrl)}</span>
      </div>
      <div class="provider-actions">
        <button data-id="${p.id}" class="btn-edit">Edit</button>
        <button data-id="${p.id}" class="btn-delete">Delete</button>
      </div>
    `;
    providersList.appendChild(card);
  });

  // Bind edit / delete
  providersList.querySelectorAll(".btn-edit").forEach((btn) => {
    btn.addEventListener("click", () => editProvider(btn.dataset.id));
  });
  providersList.querySelectorAll(".btn-delete").forEach((btn) => {
    btn.addEventListener("click", () => deleteProvider(btn.dataset.id));
  });
}

function editProvider(id) {
  const p = providers.find((x) => x.id === id);
  if (!p) return;
  editingProviderId = id;
  $("#provider-name").value = p.name;
  $("#provider-key").value = p.apiKey || "";
  $("#provider-url").value = p.baseUrl;
  $("#provider-model").value = p.model;
  $("#btn-save-provider").textContent = "Update Provider";
}

async function deleteProvider(id) {
  providers = providers.filter((p) => p.id !== id);
  await saveProviders();
  renderProvidersList();
  populateModelSelects();
}

function clearProviderForm() {
  editingProviderId = null;
  $("#provider-name").value = "";
  $("#provider-key").value = "";
  $("#provider-url").value = "";
  $("#provider-model").value = "";
  $("#btn-save-provider").textContent = "Save Provider";
  fetchStatus.textContent = "";
  availableModels.classList.add("hidden");
  availableModels.innerHTML = "";
}

async function saveProvider() {
  const name = $("#provider-name").value.trim();
  const apiKey = $("#provider-key").value.trim();
  const baseUrl = $("#provider-url").value.trim();
  const model = $("#provider-model").value.trim();

  if (!name || !baseUrl || !model) {
    fetchStatus.textContent = "Name, Base URL and Model are required.";
    fetchStatus.className = "status-msg error";
    return;
  }

  if (editingProviderId) {
    const idx = providers.findIndex((p) => p.id === editingProviderId);
    if (idx !== -1) {
      providers[idx] = { ...providers[idx], name, apiKey, baseUrl, model };
    }
  } else {
    providers.push({
      id: crypto.randomUUID(),
      name,
      apiKey,
      baseUrl,
      model
    });
  }

  await saveProviders();
  renderProvidersList();
  populateModelSelects();
  clearProviderForm();
  fetchStatus.textContent = "Saved locally ✓";
  fetchStatus.className = "status-msg success";
}

async function fetchModels() {
  const baseUrl = $("#provider-url").value.trim();
  const apiKey = $("#provider-key").value.trim();

  if (!baseUrl) {
    fetchStatus.textContent = "Enter a Base URL first.";
    fetchStatus.className = "status-msg error";
    return;
  }

  fetchStatus.textContent = "Fetching models…";
  fetchStatus.className = "status-msg";
  availableModels.classList.add("hidden");
  availableModels.innerHTML = "";

  try {
    const url = baseUrl.replace(/\/$/, "") + "/models";
    const headers = {};
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);

    const data = await res.json();
    const models = (data.data || data.models || []).map((m) => m.id || m.name).filter(Boolean);

    if (models.length === 0) {
      fetchStatus.textContent = "No models returned.";
      fetchStatus.className = "status-msg error";
      return;
    }

    fetchStatus.textContent = `Found ${models.length} model(s). Click to use.`;
    fetchStatus.className = "status-msg success";

    availableModels.classList.remove("hidden");
    models.forEach((m) => {
      const div = document.createElement("div");
      div.className = "model-option";
      div.textContent = m;
      div.addEventListener("click", () => {
        $("#provider-model").value = m;
        availableModels.classList.add("hidden");
      });
      availableModels.appendChild(div);
    });
  } catch (err) {
    fetchStatus.textContent = `Fetch failed: ${err.message}`;
    fetchStatus.className = "status-msg error";
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
 
