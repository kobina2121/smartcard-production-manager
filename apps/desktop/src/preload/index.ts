// apps/desktop/src/preload/index.ts
import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("scpm", {
  getServerUrl: () => ipcRenderer.invoke("config:getServerUrl"),
});
