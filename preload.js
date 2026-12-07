const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
    getUserDataPath: () => ipcRenderer.invoke('get-user-data-path'),
    runCommand: (cmd) => ipcRenderer.invoke('run-command', cmd),
    spawnCommand: (cmd) => ipcRenderer.invoke('spawn-command', cmd),
    getCachedAppIconPath: (appPath) => ipcRenderer.invoke('getCachedAppIconPath', appPath),
    escapeWindow: () => ipcRenderer.invoke('escapeWindow'),
    resizeWindow: (width, height) => ipcRenderer.invoke('resizeWindow', width, height),
    quitApp: () => ipcRenderer.invoke('quitApp'),
});
