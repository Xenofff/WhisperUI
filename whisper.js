const fs = require("fs");
const path = require("path");

let OpenAI;

async function getOpenAI(apiKey, baseURL) {
  if (!OpenAI) {
    OpenAI = (await import("openai")).default;
  }

  const config = { apiKey: apiKey || "lm-studio" };
  if (baseURL) {
    config.baseURL = baseURL;
  }
  return new OpenAI(config);
}

async function validateApiKey(apiKey) {
  try {
    const openai = await getOpenAI(apiKey);
    await openai.models.list();
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

async function validateGroqKey(apiKey) {
  try {
    const openai = await getOpenAI(apiKey, "https://api.groq.com/openai/v1");
    await openai.models.list();
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

async function testLocalServer(url) {
  try {
    const response = await fetch(`${url}/v1/models`, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return { valid: false, error: `HTTP ${response.status}` };
    }
    const data = await response.json();
    const models = data.data?.map((m) => m.id) || [];
    return { valid: true, models };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

async function getLocalModels(url) {
  try {
    const response = await fetch(`${url}/v1/models`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.data?.map((m) => m.id) || [];
  } catch {
    return [];
  }
}

async function transcribeAudio({
  filePath,
  apiKey,
  language,
  model,
  useLocal,
  localUrl,
  useGroq,
  groqKey,
  outputFormat,
}) {
  let baseURL;
  let authKey;

  if (useGroq) {
    baseURL = "https://api.groq.com/openai/v1";
    authKey = groqKey;
  } else if (useLocal) {
    baseURL = `${localUrl}/v1`;
    authKey = "lm-studio";
  } else {
    authKey = apiKey;
  }

  const openai = await getOpenAI(authKey, baseURL);

  const fileBuffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).replace(".", "");

  const mimeMap = {
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    flac: "audio/flac",
    webm: "audio/webm",
    mp4: "video/mp4",
  };

  const file = new File([fileBuffer], path.basename(filePath), {
    type: mimeMap[ext] || "audio/mpeg",
  });

  const useVerbose = outputFormat === "srt";

  const requestBody = {
    file,
    model: model || "whisper-1",
    response_format: useVerbose ? "verbose_json" : "text",
  };

  if (language) {
    requestBody.language = language;
  }

  const response = await openai.audio.transcriptions.create(requestBody);

  if (useVerbose) {
    const segments = response.segments || [];
    const srt = segmentsToSrt(segments);
    return { text: srt, segments };
  }

  return { text: response };
}

function segmentsToSrt(segments) {
  return segments
    .map((seg, i) => {
      const start = formatSrtTime(seg.start);
      const end = formatSrtTime(seg.end);
      const text = seg.text.trim();
      return `${i + 1}\n${start} --> ${end}\n${text}`;
    })
    .join("\n\n");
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

module.exports = { transcribeAudio, validateApiKey, validateGroqKey, testLocalServer, getLocalModels };
