const { app, BrowserWindow, ipcMain, Notification, nativeImage, Tray, Menu, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let drinkAlarmTimer = null;
let alarmStartTime = null;
let intervalMinutes = 30;

// ==================== 创建主窗口 ====================
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 380,
    height: 700,
    minWidth: 360,
    minHeight: 600,
    resizable: true,
    frame: false, // 无边框，自定义标题栏
    transparent: false,
    backgroundColor: '#eaf5ff',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');

  // 开发模式：打开 DevTools（发布时可注释掉）
  mainWindow.webContents.openDevTools({ mode: 'detach' });

  // 窗口关闭时隐藏到托盘而不是退出
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // 开发模式下打开 DevTools（发布时可注释掉）
  // mainWindow.webContents.openDevTools({ mode: 'detach' });
}

// ==================== 系统托盘 ====================
function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon-16.png');
  const icon = nativeImage.createFromPath(iconPath);
  
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示主界面', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
    { type: 'separator' },
    { label: '退出应用', click: () => quitApp() }
  ]);
  tray.setToolTip('吃喝拉撒 - 健康追踪器');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function quitApp() {
  app.isQuitting = true;
  stopDrinkAlarm();
  app.quit();
}

// ==================== 数据存储路径 ====================
function getStoragePath() {
  const userDataPath = app.getPath('userData');
  const storageDir = path.join(userDataPath, 'daily-tracker-data');
  if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
  }
  return path.join(storageDir, 'storage.json');
}

// ==================== IPC: 数据存储 ====================
function loadData() {
  try {
    const data = fs.readFileSync(getStoragePath(), 'utf-8');
    return JSON.parse(data);
  } catch {
    return {};
  }
}

function saveData(data) {
  fs.writeFileSync(getStoragePath(), JSON.stringify(data, null, 2), 'utf-8');
}

ipcMain.handle('storage-get', (event, keys) => {
  const data = loadData();
  const result = {};
  (Array.isArray(keys) ? keys : [keys]).forEach(key => {
    result[key] = data[key] !== undefined ? data[key] : null;
  });
  return Array.isArray(keys) ? result : result[keys];
});

ipcMain.handle('storage-set', (event, data) => {
  const allData = loadData();
  Object.assign(allData, data);
  saveData(allData);
  return true;
});

// ==================== IPC: 喝水闹钟 ====================
function startDrinkAlarm(minutes) {
  stopDrinkAlarm();
  intervalMinutes = minutes || 30;
  alarmStartTime = Date.now();

  drinkAlarmTimer = setInterval(() => {
    sendDrinkNotification();
  }, intervalMinutes * 60 * 1000);

  // 同时通知渲染进程
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('alarm-started', { alarmStartTime, intervalMinutes });
  }
}

function stopDrinkAlarm() {
  if (drinkAlarmTimer) {
    clearInterval(drinkAlarmTimer);
    drinkAlarmTimer = null;
  }
  alarmStartTime = null;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('alarm-stopped');
  }
}

function resetDrinkAlarm(minutes) {
  startDrinkAlarm(minutes || intervalMinutes);
}

function sendDrinkNotification() {
  const data = loadData();
  // 必须同时满足：提醒已开启 + 通知已开启
  if (!data.notifEnabled || !data.timerRunning) return;

  // 系统通知（Windows 不支持 action 按钮，仅做提醒）
  const notification = new Notification({
    title: '喝水提醒 💧',
    body: '该喝水啦！点击应用内弹窗操作。',
    icon: path.join(__dirname, 'assets', 'icon128.png'),
    silent: false
  });
  notification.show();

  // 发送消息给渲染进程，显示带按钮的应用内弹窗
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('show-drink-reminder');
  }
}

ipcMain.on('set-alarm', (event, minutes) => {
  startDrinkAlarm(minutes);
});

ipcMain.on('cancel-alarm', () => {
  stopDrinkAlarm();
});

ipcMain.on('reset-alarm', (event, minutes) => {
  resetDrinkAlarm(minutes);
});

// ==================== IPC: 窗口控制 ====================
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.hide();
});

// ==================== 应用生命周期 ====================
app.whenReady().then(() => {
  createWindow();
  createTray();

  // 恢复之前的闹钟状态
  const data = loadData();
  if (data.timerRunning && data.intervalMinutes) {
    startDrinkAlarm(data.intervalMinutes);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // 全局快捷键：Ctrl+Shift+D 显示窗口
  globalShortcut.register('CommandOrControl+Shift+D', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') quitApp();
});

app.on('before-quit', () => {
  app.isQuitting = true;
  globalShortcut.unregisterAll();
});
