const apiKeyInput = document.getElementById("apiKey");
const toggleKeyBtn = document.getElementById("toggleKeyBtn");
const validateKeyBtn = document.getElementById("validateKeyBtn");
const keyStatus = document.getElementById("keyStatus");
const selectFileBtn = document.getElementById("selectFileBtn");
const fileNameSpan = document.getElementById("fileName");
const languageSelect = document.getElementById("language");
const modelSelect = document.getElementById("model");
const charsPerLineSlider = document.getElementById("charsPerLine");
const charsValueSpan = document.getElementById("charsValue");
const wordsPerLineSlider = document.getElementById("wordsPerLine");
const wordsValueSpan = document.getElementById("wordsValue");
const transcribeBtn = document.getElementById("transcribeBtn");
const progressDiv = document.getElementById("progress");
const resultSection = document.getElementById("resultSection");
const resultTextarea = document.getElementById("result");
const copyBtn = document.getElementById("copyBtn");
const saveBtn = document.getElementById("saveBtn");

// Source toggle
const sourceOpenAI = document.getElementById("sourceOpenAI");
const sourceGroq = document.getElementById("sourceGroq");
const sourceLocal = document.getElementById("sourceLocal");
const openaiSection = document.getElementById("openaiSection");
const groqSection = document.getElementById("groqSection");
const localSection = document.getElementById("localSection");
const localUrlInput = document.getElementById("localUrl");
const testLocalBtn = document.getElementById("testLocalBtn");
const localStatus = document.getElementById("localStatus");
const openaiModels = document.getElementById("openaiModels");
const groqModels = document.getElementById("groqModels");
const localModels = document.getElementById("localModels");

// Groq
const groqKeyInput = document.getElementById("groqKey");
const toggleGroqBtn = document.getElementById("toggleGroqBtn");
const validateGroqBtn = document.getElementById("validateGroqBtn");
const groqStatus = document.getElementById("groqStatus");

// Output format
const formatTextBtn = document.getElementById("formatText");
const formatSrtBtn = document.getElementById("formatSrt");

let selectedFilePath = null;
let currentSource = "openai";
let currentOutputFormat = "text";
let lastResultFormat = "text";

// --- Config ---
async function loadConfig() {
  const config = await window.whisperAPI.loadConfig();
  if (config.apiKey) apiKeyInput.value = config.apiKey;
  if (config.groqKey) groqKeyInput.value = config.groqKey;
  if (config.localUrl) localUrlInput.value = config.localUrl;
  if (config.source) setSource(config.source);
  if (config.language) languageSelect.value = config.language;
  if (config.charsPerLine !== undefined) {
    charsPerLineSlider.value = config.charsPerLine;
    charsValueSpan.textContent = config.charsPerLine;
  }
  if (config.wordsPerLine !== undefined) {
    wordsPerLineSlider.value = config.wordsPerLine;
    wordsValueSpan.textContent = config.wordsPerLine;
  }
  if (config.outputFormat) {
    if (config.outputFormat === "srt") {
      formatSrtBtn.click();
    }
  }
}

function saveConfig() {
  const config = {
    apiKey: apiKeyInput.value.trim(),
    groqKey: groqKeyInput.value.trim(),
    localUrl: localUrlInput.value.trim(),
    source: currentSource,
    language: languageSelect.value,
    charsPerLine: parseInt(charsPerLineSlider.value, 10),
    wordsPerLine: parseInt(wordsPerLineSlider.value, 10),
    outputFormat: currentOutputFormat,
  };
  window.whisperAPI.saveConfig(config);
}

// --- Source toggle ---
function setSource(source) {
  currentSource = source;

  sourceOpenAI.classList.toggle("active", source === "openai");
  sourceGroq.classList.toggle("active", source === "groq");
  sourceLocal.classList.toggle("active", source === "local");

  openaiSection.classList.toggle("hidden", source !== "openai");
  groqSection.classList.toggle("hidden", source !== "groq");
  localSection.classList.toggle("hidden", source !== "local");

  openaiModels.classList.toggle("hidden", source !== "openai");
  groqModels.classList.toggle("hidden", source !== "groq");
  localModels.classList.toggle("hidden", source !== "local");

  if (source === "openai") modelSelect.value = "whisper-1";
  else if (source === "groq") modelSelect.value = "whisper-large-v3";
  else if (source === "local") {
    const firstLocal = localModels.querySelector("option");
    if (firstLocal) modelSelect.value = firstLocal.value;
  }

  updateTranscribeButton();
}

sourceOpenAI.addEventListener("click", () => { setSource("openai"); saveConfig(); });
sourceGroq.addEventListener("click", () => { setSource("groq"); saveConfig(); });
sourceLocal.addEventListener("click", () => { setSource("local"); saveConfig(); });

// --- Output format toggle ---
formatTextBtn.addEventListener("click", () => {
  currentOutputFormat = "text";
  formatTextBtn.classList.add("active");
  formatSrtBtn.classList.remove("active");
  saveBtn.textContent = "Сохранить .txt";
  saveConfig();
});

formatSrtBtn.addEventListener("click", () => {
  currentOutputFormat = "srt";
  formatSrtBtn.classList.add("active");
  formatTextBtn.classList.remove("active");
  saveBtn.textContent = "Сохранить .srt";
  saveConfig();
});

// --- API Key toggle (OpenAI) ---
toggleKeyBtn.addEventListener("click", () => {
  const isPassword = apiKeyInput.type === "password";
  apiKeyInput.type = isPassword ? "text" : "password";
  toggleKeyBtn.textContent = isPassword ? "🔒" : "👁";
});

// --- Validate API key (OpenAI) ---
validateKeyBtn.addEventListener("click", async () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    showStatus(keyStatus, "Введите API ключ", "error");
    return;
  }

  validateKeyBtn.disabled = true;
  validateKeyBtn.textContent = "Проверка...";

  const result = await window.whisperAPI.validateApiKey(key);

  validateKeyBtn.disabled = false;
  validateKeyBtn.textContent = "Проверить";

  if (result.valid) {
    showStatus(keyStatus, "Ключ действителен", "success");
    saveConfig();
  } else {
    showStatus(keyStatus, `Ошибка: ${result.error}`, "error");
  }
});

// --- API Key toggle (Groq) ---
toggleGroqBtn.addEventListener("click", () => {
  const isPassword = groqKeyInput.type === "password";
  groqKeyInput.type = isPassword ? "text" : "password";
  toggleGroqBtn.textContent = isPassword ? "🔒" : "👁";
});

// --- Validate API key (Groq) ---
validateGroqBtn.addEventListener("click", async () => {
  const key = groqKeyInput.value.trim();
  if (!key) {
    showStatus(groqStatus, "Введите API ключ Groq", "error");
    return;
  }

  validateGroqBtn.disabled = true;
  validateGroqBtn.textContent = "Проверка...";

  const result = await window.whisperAPI.validateGroqKey(key);

  validateGroqBtn.disabled = false;
  validateGroqBtn.textContent = "Проверить";

  if (result.valid) {
    showStatus(groqStatus, "Ключ действителен", "success");
    saveConfig();
  } else {
    showStatus(groqStatus, `Ошибка: ${result.error}`, "error");
  }
});

// --- Test local server ---
testLocalBtn.addEventListener("click", async () => {
  const url = localUrlInput.value.trim();
  if (!url) {
    showStatus(localStatus, "Введите адрес сервера", "error");
    return;
  }

  testLocalBtn.disabled = true;
  testLocalBtn.textContent = "Проверка...";

  const result = await window.whisperAPI.testLocalServer(url);

  testLocalBtn.disabled = false;
  testLocalBtn.textContent = "Тест";

  if (result.valid) {
    showStatus(
      localStatus,
      `Сервер доступен. Моделей: ${result.models.length}`,
      "success"
    );

    localModels.innerHTML = "";
    if (result.models.length === 0) {
      const opt = document.createElement("option");
      opt.value = "whisper";
      opt.textContent = "whisper (по умолчанию)";
      localModels.appendChild(opt);
    } else {
      result.models.forEach((modelId) => {
        const opt = document.createElement("option");
        opt.value = modelId;
        opt.textContent = modelId;
        localModels.appendChild(opt);
      });
    }

    const firstLocal = localModels.querySelector("option");
    if (firstLocal) modelSelect.value = firstLocal.value;
    saveConfig();
  } else {
    showStatus(localStatus, `Ошибка: ${result.error}`, "error");
  }
});

function showStatus(el, text, type) {
  el.textContent = text;
  el.className = `status ${type}`;
}

// --- File selection ---
selectFileBtn.addEventListener("click", async () => {
  const filePath = await window.whisperAPI.selectAudioFile();
  if (filePath) {
    selectedFilePath = filePath;
    const name = filePath.split(/[\\/]/).pop();
    fileNameSpan.textContent = name;
    fileNameSpan.title = filePath;
    updateTranscribeButton();
  }
});

// --- Chars per line slider ---
charsPerLineSlider.addEventListener("input", () => {
  const val = parseInt(charsPerLineSlider.value, 10);
  charsValueSpan.textContent = val === 0 ? "0" : val;
  saveConfig();
});

// --- Words per line slider ---
wordsPerLineSlider.addEventListener("input", () => {
  const val = parseInt(wordsPerLineSlider.value, 10);
  wordsValueSpan.textContent = val === 0 ? "0" : val;
  saveConfig();
});

// --- Language / model change save ---
languageSelect.addEventListener("change", saveConfig);
modelSelect.addEventListener("change", saveConfig);
localUrlInput.addEventListener("change", saveConfig);
apiKeyInput.addEventListener("change", saveConfig);
groqKeyInput.addEventListener("change", saveConfig);

// --- Transcribe ---
transcribeBtn.addEventListener("click", async () => {
  if (!selectedFilePath) return;

  const apiKey = apiKeyInput.value.trim();
  const groqKey = groqKeyInput.value.trim();

  if (currentSource === "openai" && !apiKey) {
    showStatus(keyStatus, "Введите API ключ", "error");
    return;
  }

  if (currentSource === "groq" && !groqKey) {
    showStatus(groqStatus, "Введите API ключ Groq", "error");
    return;
  }

  setProgress(true);

  const result = await window.whisperAPI.transcribe({
    filePath: selectedFilePath,
    apiKey,
    groqKey,
    language: languageSelect.value,
    model: modelSelect.value,
    charsPerLine: parseInt(charsPerLineSlider.value, 10),
    wordsPerLine: parseInt(wordsPerLineSlider.value, 10),
    useLocal: currentSource === "local",
    localUrl: localUrlInput.value.trim(),
    useGroq: currentSource === "groq",
    outputFormat: currentOutputFormat,
  });

  setProgress(false);

  if (result.success) {
    resultTextarea.value = result.text;
    resultSection.classList.remove("hidden");
    lastResultFormat = currentOutputFormat;
  } else {
    const statusMap = { openai: keyStatus, groq: groqStatus, local: localStatus };
    showStatus(statusMap[currentSource], `Ошибка: ${result.error}`, "error");
  }
});

function setProgress(show) {
  progressDiv.classList.toggle("hidden", !show);
  transcribeBtn.disabled = show;
}

function updateTranscribeButton() {
  transcribeBtn.disabled = !selectedFilePath;
}

// --- Copy ---
copyBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(resultTextarea.value);
  copyBtn.textContent = "Скопировано!";
  setTimeout(() => {
    copyBtn.textContent = "Копировать";
  }, 1500);
});

// --- Save ---
saveBtn.addEventListener("click", () => {
  const text = resultTextarea.value;
  if (!text) return;

  const ext = lastResultFormat === "srt" ? "srt" : "txt";
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `transcription.${ext}`;
  a.click();
  URL.revokeObjectURL(url);
});

// --- Init ---
loadConfig();
updateTranscribeButton();
