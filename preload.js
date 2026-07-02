const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("whisperAPI", {
  loadConfig: () => ipcRenderer.invoke("load-config"),
  saveConfig: (config) => ipcRenderer.invoke("save-config", config),
  selectAudioFile: () => ipcRenderer.invoke("select-audio-file"),
  validateApiKey: (key) => ipcRenderer.invoke("validate-api-key", key),
  validateGroqKey: (key) => ipcRenderer.invoke("validate-groq-key", key),
  testLocalServer: (url) => ipcRenderer.invoke("test-local-server", url),
  getLocalModels: (url) => ipcRenderer.invoke("get-local-models", url),
  transcribe: (options) => ipcRenderer.invoke("transcribe", options),
});
