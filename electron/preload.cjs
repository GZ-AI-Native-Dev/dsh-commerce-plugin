const { contextBridge, ipcRenderer } = require("electron");

function storageCall(operation, key, value) {
  const response = ipcRenderer.sendSync("xdesign:settings", operation, key, value);
  if (response.error) throw new Error(response.error);
  return response.value;
}

contextBridge.exposeInMainWorld("xdesignStorage", {
  getItem: (key) => storageCall("getItem", key),
  setItem: (key, value) => storageCall("setItem", key, value),
  removeItem: (key) => storageCall("removeItem", key),
});
