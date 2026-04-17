const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的 API 给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 存储
  storageGet: (keys) => ipcRenderer.invoke('storage-get', keys),
  storageSet: (data) => ipcRenderer.invoke('storage-set', data),

  // 喝水闹钟
  setAlarm: (minutes) => ipcRenderer.send('set-alarm', minutes),
  cancelAlarm: () => ipcRenderer.send('cancel-alarm'),
  resetAlarm: (minutes) => ipcRenderer.send('reset-alarm', minutes),

  // 监听来自主进程的消息
  onAlarmStarted: (callback) => {
    ipcRenderer.on('alarm-started', (event, data) => callback(data));
    return () => ipcRenderer.removeAllListeners('alarm-started');
  },
  onAlarmStopped: (callback) => {
    ipcRenderer.on('alarm-stopped', () => callback());
    return () => ipcRenderer.removeAllListeners('alarm-stopped');
  },
  onDrinkRecorded: (callback) => {
    ipcRenderer.on('drink-recorded', () => callback());
    return () => ipcRenderer.removeAllListeners('drink-recorded');
  },
  onDrinkReminder: (callback) => {
    ipcRenderer.on('show-drink-reminder', () => callback());
    return () => ipcRenderer.removeAllListeners('show-drink-reminder');
  },

  // 窗口控制
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),

  // 应用信息
  isElectron: true
});
