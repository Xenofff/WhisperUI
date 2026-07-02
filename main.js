const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const {
  transcribeAudio,
  validateApiKey,
  validateGroqKey,
  testLocalServer,
  getLocalModels,
} = require("./whisper");

let mainWindow;

const configPath = path.join(app.getPath("userData"), "config.json");

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
  } catch {}
  return {};
}

function saveConfig(config) {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
  } catch {}
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 600,
    minHeight: 500,
    title: "Whisper UI",
    backgroundColor: "#1a1a2e",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile("index.html");

  if (process.argv.includes("--dev")) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// --- IPC Handlers ---

ipcMain.handle("load-config", () => {
  return loadConfig();
});

ipcMain.handle("save-config", (_event, config) => {
  saveConfig(config);
  return { success: true };
});

ipcMain.handle("select-audio-file", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Выберите аудиофайл",
    filters: [
      {
        name: "Аудиофайлы",
        extensions: ["mp3", "wav", "m4a", "ogg", "flac", "webm", "mp4"],
      },
    ],
    properties: ["openFile"],
  });

  if (result.canceled) return null;
  return result.filePaths[0];
});

ipcMain.handle("validate-api-key", async (_event, apiKey) => {
  return await validateApiKey(apiKey);
});

ipcMain.handle("validate-groq-key", async (_event, apiKey) => {
  return await validateGroqKey(apiKey);
});

ipcMain.handle("test-local-server", async (_event, url) => {
  return await testLocalServer(url);
});

ipcMain.handle("get-local-models", async (_event, url) => {
  return await getLocalModels(url);
});

ipcMain.handle(
  "transcribe",
  async (_event, {
    filePath,
    apiKey,
    language,
    model,
    charsPerLine,
    wordsPerLine,
    useLocal,
    localUrl,
    useGroq,
    groqKey,
    outputFormat,
  }) => {
    try {
      const result = await transcribeAudio({
        filePath,
        apiKey,
        language,
        model,
        useLocal,
        localUrl,
        useGroq,
        groqKey,
        outputFormat,
      });

      let formatted;
      if (outputFormat === "srt" && result.segments) {
        formatted = formatSrtWithLimits(result.segments, charsPerLine, wordsPerLine);
      } else if (outputFormat === "srt") {
        formatted = result.text;
      } else {
        formatted = formatWithCharsPerLine(result.text, charsPerLine, wordsPerLine);
      }

      return { success: true, text: formatted, raw: result.text };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
);

function formatWithCharsPerLine(text, charsPerLine, wordsPerLine) {
  const words = text.split(/\s+/);
  const lines = [];
  let currentLine = "";
  let wordCount = 0;

  for (const word of words) {
    const charLimitHit = charsPerLine > 0 && currentLine.length + word.length + 1 > charsPerLine;
    const wordLimitHit = wordsPerLine > 0 && wordCount >= wordsPerLine;

    if (charLimitHit || wordLimitHit) {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
      wordCount = 1;
    } else {
      currentLine = currentLine ? `${currentLine} ${word}` : word;
      wordCount++;
    }
  }
  if (currentLine) lines.push(currentLine);

  return lines.join("\n");
}

function formatSrtWithLimits(segments, charsPerLine, wordsPerLine) {
  const hasLimits = (charsPerLine > 0) || (wordsPerLine > 0);

  if (!hasLimits) {
    return segments
      .map((seg, i) => {
        const start = formatSrtTime(seg.start);
        const end = formatSrtTime(seg.end);
        const text = seg.text.trim();
        return `${i + 1}\n${start} --> ${end}\n${text}`;
      })
      .join("\n\n");
  }

  const result = [];
  let counter = 1;

  for (const seg of segments) {
    const text = seg.text.trim();
    const wrappedLines = splitText(text, charsPerLine, wordsPerLine);
    const duration = seg.end - seg.start;
    const timePerChar = duration / (text.length || 1);

    let charOffset = 0;

    for (const line of wrappedLines) {
      const start = seg.start + charOffset * timePerChar;
      const end = seg.start + (charOffset + line.length) * timePerChar;

      result.push(
        `${counter}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${line}`
      );
      counter++;
      charOffset += line.length + 1;
    }
  }

  return result.join("\n\n");
}

function splitText(text, charsPerLine, wordsPerLine) {
  const words = text.split(/\s+/);
  const lines = [];
  let currentLine = "";
  let wordCount = 0;

  for (const word of words) {
    const charLimitHit = charsPerLine > 0 && currentLine.length + word.length + 1 > charsPerLine;
    const wordLimitHit = wordsPerLine > 0 && wordCount >= wordsPerLine;

    if (charLimitHit || wordLimitHit) {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
      wordCount = 1;
    } else {
      currentLine = currentLine ? `${currentLine} ${word}` : word;
      wordCount++;
    }
  }
  if (currentLine) lines.push(currentLine);

  return lines;
}

function formatSrtTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return (
    String(h).padStart(2, "0") +
    ":" +
    String(m).padStart(2, "0") +
    ":" +
    String(s).padStart(2, "0") +
    "," +
    String(ms).padStart(3, "0")
  );
}
