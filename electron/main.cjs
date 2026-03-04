const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const url = require('url');
const fs = require('fs');
const os = require('os');

console.log('Electron app starting...');

// IPC 处理文件系统操作
ipcMain.handle('getGachaUrl', async (event, gameType) => {
  console.log(`Main process: Getting gacha URL for ${gameType}`);
  
  // 获取 LocalLow 目录
  function getLocalLowRoot() {
    const home = os.homedir();
    if (process.platform === 'win32') {
      return path.join(home, 'AppData', 'LocalLow');
    } else if (process.platform === 'darwin') {
      return path.join(home, 'Library', 'Logs');
    }
    return null;
  }

  // 从 Player.log 中查找游戏安装目录
  function getGameInstallPath(gameType) {
    console.log(`Main process: Looking for ${gameType} install path`);
    const root = getLocalLowRoot();
    if (!root) return null;

    const vendors = ['miHoYo', 'Cognosphere'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i
    };

    for (const vendor of vendors) {
      const vendorDir = path.join(root, vendor);
      if (!fs.existsSync(vendorDir)) continue;

      for (const sub of fs.readdirSync(vendorDir)) {
        if (!gamePatterns[gameType].test(sub)) continue;
        const logFile = path.join(vendorDir, sub, 'Player.log');
        if (!fs.existsSync(logFile)) continue;

        const content = fs.readFileSync(logFile, 'utf-8');
        let regex;
        switch (gameType) {
          case 'starrail':
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?StarRail_Data)[\\/]/i;
            break;
          case 'zenless':
            regex = /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)(?:[\\/][^\\/\r\n]*)?/i;
            break;
          case 'genshin':
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?GenshinImpact_Data)[\\/]/i;
            break;
          default:
            return null;
        }

        const match = content.match(regex);
        if (match && match[1]) {
          console.log(`Main process: Found game install path: ${match[1]}`);
          return match[1] + path.sep;
        }
      }
    }
    return null;
  }

  // 从缓存文件 data_2 提取 URL
  function getUrlFromCache(gameType) {
    console.log(`Main process: Getting URL from cache for ${gameType}`);
    const installPath = getGameInstallPath(gameType);
    if (!installPath) return null;
    const wc = path.join(installPath, 'webCaches');
    if (!fs.existsSync(wc)) return null;
    const versions = fs.readdirSync(wc)
      .filter(v => /^\d+\.\d+\.\d+\.\d+$/.test(v))
      .sort().reverse();
    if (!versions.length) return null;
    const cacheFile = path.join(wc, versions[0], 'Cache', 'Cache_Data', 'data_2');
    if (!fs.existsSync(cacheFile)) return null;
    const raw = fs.readFileSync(cacheFile, 'utf-8');
    const parts = raw.split('1/0/');
    for (let i = parts.length - 1; i >= 0; i--) {
      const ln = parts[i];
      if (ln.startsWith('http') && ln.includes('getGachaLog')) {
        return ln.split('\0')[0];
      }
    }
    return null;
  }

  // 从 Player.log 中匹配 URL
  function getUrlFromLog(gameType) {
    console.log(`Main process: Getting URL from log for ${gameType}`);
    const root = getLocalLowRoot();
    if (!root) return null;

    const vendors = ['miHoYo', 'Cognosphere'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i
    };

    const urlRegex =
      /https?:\/\/[^\s\r\n]+getGachaLog[^\s\r\n]+auth_appid=webview_gacha[^\s\r\n]+/gi;

    for (const vendor of vendors) {
      const vendorDir = path.join(root, vendor);
      if (!fs.existsSync(vendorDir)) continue;
      for (const sub of fs.readdirSync(vendorDir)) {
        if (!gamePatterns[gameType].test(sub)) continue;
        const logFile = path.join(vendorDir, sub, 'Player.log');
        if (!fs.existsSync(logFile)) continue;
        const txt = fs.readFileSync(logFile, 'utf-8');

        let match;
        while ((match = urlRegex.exec(txt))) {
          return match[0];
        }
      }
    }
    return null;
  }

  // 只保留核心参数并重建基础 URL
  function sanitizeUrl(rawUrl) {
    try {
      const urlObj = new URL(rawUrl);
      const gameBiz = urlObj.searchParams.get('game_biz');
      console.log(`Main process: game_biz: ${gameBiz}`);

      if (!gameBiz) {
        throw new Error('Missing game_biz parameter');
      }

      // 每个游戏保留的参数列表
      const keepParamsMap = {
        'hk4e_cn': [ // 原神
          'authkey_ver',
          'sign_type',
          'auth_appid',
          'lang',
          'authkey',
          'game_biz',
          'size'
        ],
        'hkrpg_cn': [ // 星穹铁道
          'authkey_ver',
          'sign_type',
          'auth_appid',
          'lang',
          'authkey',
          'game_biz',
          'size'
        ],
        'nap_cn': [ // 绝区零
          'authkey_ver',
          'sign_type',
          'auth_appid',
          'lang',
          'authkey',
          'game_biz',
          'size'
        ]
      };

      const keepKeys = keepParamsMap[gameBiz];
      if (!keepKeys) {
        throw new Error(`Unsupported game_biz: ${gameBiz}`);
      }

      const base = urlObj.origin + urlObj.pathname;
      const params = new URLSearchParams();

      for (const key of keepKeys) {
        const value = urlObj.searchParams.get(key);
        if (value !== null) {
          params.set(key, value);
        }
      }

      return `${base}?${params.toString()}`;
    } catch (err) {
      console.error(`Main process: Invalid URL format: ${rawUrl}`, err);
      throw new Error('Invalid URL format or unsupported game_biz');
    }
  }

  // 获取并 sanitize 基础 URL
  function getGachaUrl(gameType) {
    const raw = getUrlFromCache(gameType) || getUrlFromLog(gameType);
    if (!raw) {
      throw new Error('无法提取抽卡记录 URL');
    }
    return sanitizeUrl(raw);
  }

  try {
    const url = getGachaUrl(gameType);
    console.log(`Main process: Got gacha URL: ${url}`);
    return url;
  } catch (error) {
    console.error(`Main process: Error getting gacha URL:`, error);
    throw error;
  }
});

// IPC 处理网络请求
ipcMain.handle('fetchGachaPage', async (event, url) => {
  console.log(`Main process: Fetching gacha page: ${url}`);
  const https = require('https');
  const http = require('http');
  
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    
    protocol.get(url, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          console.log(`Main process: Received response with retcode: ${response.retcode}`);
          resolve(response);
        } catch (error) {
          console.error(`Main process: Error parsing response:`, error);
          reject(new Error('Error parsing response'));
        }
      });
    }).on('error', (error) => {
      console.error(`Main process: Network error:`, error);
      reject(new Error(`Network error: ${error.message}`));
    });
  });
});

// IPC 处理抽卡记录存储
ipcMain.handle('saveGachaRecords', async (event, { uid, game, records }) => {
  console.log(`Main process: Saving gacha records for ${game} ${uid}`);
  
  try {
    // 获取应用数据目录
    const appDataPath = app.getPath('userData');
    const gachaDataPath = path.join(appDataPath, 'gacha_records');
    
    // 确保目录存在
    if (!fs.existsSync(gachaDataPath)) {
      fs.mkdirSync(gachaDataPath, { recursive: true });
    }
    
    // 生成文件路径
    const filePath = path.join(gachaDataPath, `${game}_${uid}.json`);
    
    // 准备存储数据
    const data = {
      records,
      timestamp: Date.now(),
      ttl: 86400 // 缓存 24 小时
    };
    
    // 写入文件
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    console.log(`Main process: Saved gacha records to ${filePath}`);
    return true;
  } catch (error) {
    console.error(`Main process: Error saving gacha records:`, error);
    return false;
  }
});

// IPC 处理抽卡记录读取
ipcMain.handle('getGachaRecords', async (event, { uid, game }) => {
  console.log(`Main process: Getting gacha records for ${game} ${uid}`);
  
  try {
    // 获取应用数据目录
    const appDataPath = app.getPath('userData');
    const gachaDataPath = path.join(appDataPath, 'gacha_records');
    
    // 生成文件路径
    const filePath = path.join(gachaDataPath, `${game}_${uid}.json`);
    
    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      console.log(`Main process: Gacha records file not found: ${filePath}`);
      return [];
    }
    
    // 读取文件
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    
    // 检查缓存是否过期
    const now = Date.now();
    if (now - data.timestamp > data.ttl * 1000) {
      console.log(`Main process: Gacha records expired`);
      return [];
    }
    
    console.log(`Main process: Loaded gacha records from ${filePath}`);
    return data.records;
  } catch (error) {
    console.error(`Main process: Error getting gacha records:`, error);
    return [];
  }
});

// 写入预加载脚本文件
function createPreloadScript() {
  const preloadContent = `
  const { ipcRenderer } = require('electron');

  // 暴露 ipcRenderer 到全局对象
  window.ipcRenderer = ipcRenderer;
  window.electron = {
    ipcRenderer
  };
  `;
  
  const preloadPath = path.join(__dirname, 'preload.js');
  fs.writeFileSync(preloadPath, preloadContent);
  return preloadPath;
}

function createWindow() {
  console.log('Creating window...');
  const preloadPath = createPreloadScript();
  
  // 获取屏幕分辨率
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;
  console.log(`Screen resolution: ${screenWidth}x${screenHeight}`);
  
  // 根据屏幕分辨率智能调整窗口大小
  let windowWidth, windowHeight;
  if (screenWidth >= 1920 && screenHeight >= 1080) {
    // 1080p 及以上分辨率
    windowWidth = 1600;
    windowHeight = 900;
  } else if (screenWidth >= 1366 && screenHeight >= 768) {
    // 720p 及以上分辨率
    windowWidth = 1400;
    windowHeight = 800;
  } else {
    // 低分辨率
    windowWidth = Math.floor(screenWidth * 0.85);
    windowHeight = Math.floor(screenHeight * 0.8);
  }
  
  console.log(`Window size: ${windowWidth}x${windowHeight}`);
  
  let mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    frame: false,
    resizable: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      devTools: true,
      preload: preloadPath
    }
  });

  // 在开发环境中加载 Vite 开发服务器
  // 在生产环境中加载构建后的文件
  const isDev = process.env.NODE_ENV !== 'production';
  console.log('Is dev:', isDev);
  
  if (isDev) {
    console.log('Loading from http://localhost:5173');
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const buildPath = path.join(__dirname, '../build/index.html');
    console.log('Loading from build:', buildPath);
    mainWindow.loadURL(url.format({
      pathname: buildPath,
      protocol: 'file:',
      slashes: true
    }));
  }

  mainWindow.on('closed', function () {
    console.log('Window closed');
    mainWindow = null;
  });
  
  mainWindow.on('ready-to-show', function () {
    console.log('Window ready to show');
    mainWindow.show();
  });
  
  mainWindow.webContents.on('did-fail-load', function (event, errorCode, errorDescription) {
    console.log('Failed to load:', errorCode, errorDescription);
  });
  
  mainWindow.webContents.on('did-finish-load', function () {
    console.log('Finished loading');
  });
}

app.whenReady().then(() => {
  console.log('App ready');
  createWindow();

  app.on('activate', function () {
    console.log('App activated');
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  console.log('All windows closed');
  if (process.platform !== 'darwin') app.quit();
});

app.on('quit', function () {
  console.log('App quitting');
});
