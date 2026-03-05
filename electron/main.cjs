const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const url = require('url');
const fs = require('fs');
const os = require('os');
const Registry = require('winreg');
const Database = require('better-sqlite3');

// 初始化数据库
let db;
function initDatabase() {
  console.log('Starting database initialization...');
  try {
    const dbPath = path.join(app.getPath('userData'), 'gamedata.db');
    console.log('Database path:', dbPath);
    
    // 检查目录是否存在
    const dbDir = path.dirname(dbPath);
    if (!fs.existsSync(dbDir)) {
      console.log('Creating database directory...');
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    console.log('Opening database...');
    db = new Database(dbPath);
    console.log('Database opened successfully');
    
    // 创建玩家数据表
    console.log('Creating players table...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL,
        game TEXT NOT NULL,
        data TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        ttl INTEGER NOT NULL,
        UNIQUE(uid, game)
      );
    `);
    console.log('Players table created');

    // 创建角色数据表
    console.log('Creating characters table...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS characters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL,
        game TEXT NOT NULL,
        character_id TEXT NOT NULL,
        data TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        UNIQUE(uid, game, character_id)
      );
    `);
    console.log('Characters table created');

    // 创建抽卡记录表
    console.log('Creating gacha_records table...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS gacha_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL,
        game TEXT NOT NULL,
        record_id TEXT NOT NULL,
        time TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        rarity INTEGER NOT NULL,
        pity INTEGER NOT NULL,
        is_new INTEGER NOT NULL,
        is_limited INTEGER NOT NULL,
        item_id TEXT NOT NULL,
        gacha_type TEXT NOT NULL,
        rank_type TEXT NOT NULL,
        gacha_id TEXT NOT NULL,
        UNIQUE(record_id)
      );
    `);
    console.log('Gacha_records table created');

    // 创建索引
    console.log('Creating indexes...');
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_players_uid_game ON players(uid, game);
      CREATE INDEX IF NOT EXISTS idx_characters_uid_game ON characters(uid, game);
      CREATE INDEX IF NOT EXISTS idx_characters_character_id ON characters(character_id);
      CREATE INDEX IF NOT EXISTS idx_gacha_records_uid_game ON gacha_records(uid, game);
      CREATE INDEX IF NOT EXISTS idx_gacha_records_time ON gacha_records(time);
    `);
    console.log('Indexes created');
    
    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    // 数据库初始化失败，设置 db 为 null，让应用继续运行
    db = null;
  }
}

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
    return getGameInstallPathFromLog(gameType);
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

    // 加入 Kuro Games 支持鸣潮
    const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i,
      wuthering: /Wuthering Waves|鸣潮/i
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
      ],
      'ww_cn': [ // 鸣潮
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





// 升级后的游戏匹配规则（支持多主程序名、特征文件夹名、注册表关键词）
const GAME_RULES = [
  {
    id: 'genshin',
    name: '原神',
    registryKeywords: ['原神', 'Genshin Impact', 'GenshinImpact'],
    displayNameKeywords: ['原神', 'Genshin Impact'],
    exeNames: ['YuanShen.exe', 'GenshinImpact.exe'],
    possibleSubDirs: ['', 'Genshin Impact Game', 'Game'],
    searchFolders: ['Genshin Impact', 'GenshinImpact', '原神', 'Genshin Impact Game']
  },
  {
    id: 'starrail',
    name: '崩坏：星穹铁道',
    registryKeywords: ['崩坏：星穹铁道', 'Star Rail', 'Honkai: Star Rail', 'Honkai Star Rail'],
    displayNameKeywords: ['崩坏：星穹铁道', 'Star Rail', 'Honkai Star Rail'],
    exeNames: ['StarRail.exe'],
    possibleSubDirs: ['', 'Game', 'Star Rail Game'],
    searchFolders: ['Star Rail', 'Honkai Star Rail', '崩坏：星穹铁道', 'Star Rail Game']
  },
  {
    id: 'zenless',
    name: '绝区零',
    registryKeywords: ['绝区零', 'Zenless Zone Zero', 'ZenlessZoneZero'],
    displayNameKeywords: ['绝区零', 'Zenless Zone Zero', 'ZenlessZoneZero'],
    exeNames: ['ZenlessZoneZero.exe'],
    possibleSubDirs: ['', 'Game', 'ZenlessZoneZero Game'],
    searchFolders: ['ZenlessZoneZero', 'Zenless Zone Zero', '绝区零', 'ZenlessZoneZero Game']
  },
  {
    id: 'wuthering',
    name: '鸣潮',
    registryKeywords: ['鸣潮', 'Wuthering Waves', 'WutheringWaves'],
    displayNameKeywords: ['鸣潮', 'Wuthering Waves'],
    exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'],
    possibleSubDirs: ['', 'Wuthering Waves Game', 'Game', 'Client/Binaries/Win64'],
    searchFolders: ['Wuthering Waves', 'WutheringWaves', '鸣潮', 'Wuthering Waves Game']
  }
];

// 从注册表读取游戏
async function findGamesFromRegistry() {
  console.log('Main process: Finding games from registry');
  const regLocations = [
    // 64位软件注册表
    new Registry({ hive: Registry.HKLM, key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' }),
    // 32位软件注册表
    new Registry({ hive: Registry.HKLM, key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' }),
    // 米哈游启动器专属注册表
    new Registry({ hive: Registry.HKLM, key: '\\SOFTWARE\\miHoYo' }),
    new Registry({ hive: Registry.HKCU, key: '\\Software\\miHoYo' }),
  ];

  const foundGames = [];

  for (const reg of regLocations) {
    try {
      // 获取注册表项下所有子项
      const items = await new Promise((resolve, reject) => {
        reg.keys((err, result) => err ? reject(err) : resolve(result));
      });

      // 遍历每个子项匹配游戏
      for (const item of items) {
        const itemValues = await new Promise((resolve) => {
          item.values((err, values) => err ? resolve([]) : resolve(values));
        });

        // 转为键值对方便读取
        const valueMap = Object.fromEntries(
          itemValues.map(v => [v.name.toLowerCase(), v.value])
        );

        // 匹配游戏规则
        const displayName = valueMap.displayname || '';
        const installLocation = valueMap.installlocation || valueMap.instpath || '';

        if (!installLocation || !fs.existsSync(installLocation)) continue;

        for (const game of GAME_RULES) {
          // 使用 registryKeywords 进行匹配，范围更广
          const isMatch = game.registryKeywords.some(keyword =>
            displayName.includes(keyword)
          );
          if (!isMatch) continue;

          // --- 核心改进：顺藤摸瓜 --- 
          // 在注册表提供的目录下，精准探测可能的 exe
          let foundExe = null;
          for (const subDir of game.possibleSubDirs) {
            for (const exeName of game.exeNames) {
              const checkPath = path.join(installLocation, subDir, exeName);
              if (fs.existsSync(checkPath)) {
                foundExe = checkPath;
                break;
              }
            }
            if (foundExe) break;
          }

          const launcherPath = path.join(installLocation, 'launcher.exe');
          const hasLauncher = fs.existsSync(launcherPath);

          if (foundExe || hasLauncher) {
            foundGames.push({
              name: game.name,
              installRoot: installLocation,
              launcherExe: hasLauncher ? launcherPath : null,
              gameExe: foundExe,
            });
            console.log(`Main process: Found game ${game.name} from Registry at ${foundExe || installLocation}`);
          }
        }
      }
    } catch (err) {
      console.warn('读取注册表分支失败', err);
      continue;
    }
  }

  // 去重后返回
  return Array.from(new Map(foundGames.map(item => [item.name, item])).values());
}

// 智能扫描本地磁盘中的游戏
async function findGamesFromDefaultPath() {
  console.log('Main process: Finding games from default paths (intelligent scan)');
  const foundGames = [];
  
  // 扩大盘符扫描范围
  const driveLetters = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'Z'];
  
  // 常见的外层大目录（包含 HoYoPlay 和库洛的特征目录）
  const commonDirs = ['', 'Program Files', 'Program Files (x86)', 'Games', 'Game', 'miHoYo', 'HoYoPlay', 'Kuro Games', 'KuroGames'];
  
  // 常见的游戏程序所在子目录
  const subDirs = ['', 'Game', 'Genshin Impact Game', 'Star Rail Game', 'ZenlessZoneZero Game', 'Wuthering Waves Game', 'Client/Binaries/Win64'];

  for (const drive of driveLetters) {
    for (const dir of commonDirs) {
      const basePath = dir ? path.join(`${drive}:\\`, dir) : `${drive}:\\`;

      // 如果外层基础路径都不存在，直接跳过，节省性能
      if (dir && !fs.existsSync(basePath)) continue;

      for (const game of GAME_RULES) {
        // 使用 Set 去重，收集所有可能的当前游戏的根目录
        const possibleRoots = new Set();
        possibleRoots.add(basePath);

        for (const folder of game.searchFolders) {
          possibleRoots.add(path.join(basePath, folder));
        }

        for (const root of possibleRoots) {
          if (!fs.existsSync(root)) continue;

          // 在找到的根目录中，尝试不同的子目录和 EXE 组合
          for (const sub of subDirs) {
            for (const exeName of game.exeNames) {
              const exePath = path.join(root, sub, exeName);
              
              if (fs.existsSync(exePath)) {
                foundGames.push({
                  name: game.name,
                  installRoot: root,
                  launcherExe: fs.existsSync(path.join(root, 'launcher.exe')) ? path.join(root, 'launcher.exe') : null,
                  gameExe: exePath,
                });
                console.log(`Main process: Found game ${game.name} intelligently at ${exePath}`);
              }
            }
          }
        }
      }
    }
  }
  
  // 去重后返回（以防同一个游戏通过不同路径组合被重复添加）
  return Array.from(new Map(foundGames.map(item => [item.name, item])).values());
}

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
function getGameInstallPathFromLog(gameType) {
  console.log(`Main process: Looking for ${gameType} install path from Player.log`);
  const root = getLocalLowRoot();
  if (!root) return null;

  // 加入 Kuro Games 支持鸣潮
  const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games'];
  const gamePatterns = {
    starrail: /StarRail|崩坏：星穹铁道/i,
    zenless: /ZenlessZoneZero|绝区零/i,
    genshin: /Genshin Impact|原神/i,
    wuthering: /Wuthering Waves|鸣潮/i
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
          regex = /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)/i;
          break;
        case 'genshin':
          // 修复：同时兼容国服 YuanShen_Data 和国际服 GenshinImpact_Data
          regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?(?:GenshinImpact_Data|YuanShen_Data))[\\/]/i;
          break;
        case 'wuthering':
          regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?Wuthering Waves_Data)[\\/]/i;
          break;
        default:
          return null;
      }

      const match = content.match(regex);
      if (match && match[1]) {
        console.log(`Main process: Found game install path from log: ${match[1]}`);
        return match[1] + path.sep;
      }
    }
  }
  return null;
}

// 从 Player.log 降级查找游戏
function findGamesFromPlayerLog() {
  console.log('Main process: Finding games from Player.log (fallback)');
  const foundGames = [];
  
  const gameTypeMap = {
    'starrail': { name: '崩坏：星穹铁道', exeNames: ['StarRail.exe'] },
    'genshin': { name: '原神', exeNames: ['YuanShen.exe', 'GenshinImpact.exe'] },
    'zenless': { name: '绝区零', exeNames: ['ZenlessZoneZero.exe'] },
    'wuthering': { name: '鸣潮', exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'] }
  };
  
  for (const [gameType, gameInfo] of Object.entries(gameTypeMap)) {
    const installPath = getGameInstallPathFromLog(gameType);
    if (installPath) {
      // 遍历所有可能的 exe 名称
      let exePath = null;
      for (const exeName of gameInfo.exeNames) {
        const checkPath = path.join(installPath, '..', exeName);
        if (fs.existsSync(checkPath)) {
          exePath = checkPath;
          break;
        }
      }

      if (exePath) {
        foundGames.push({
          name: gameInfo.name,
          installRoot: path.join(installPath, '..'),
          gameExe: exePath,
          launcherExe: null
        });
        console.log(`Main process: Found ${gameInfo.name} via Player.log fallback: ${exePath}`);
      }
    }
  }
  
  return foundGames;
}

// 获取文件图标的函数
async function getFileIconBase64(filePath) {
  try {
    console.log(`Getting file icon for: ${filePath}`);
    const icon = await app.getFileIcon(filePath);
    console.log('Icon obtained successfully');
    // 将图标转换为 Base64
    const base64 = icon.toDataURL();
    console.log(`Icon converted to Base64: ${base64.substring(0, 50)}...`);
    return base64;
  } catch (error) {
    console.error('Error getting file icon:', error);
    return null;
  }
}

// 智能查找所有米哈游游戏
async function findAllMiHoYoGames() {
  console.log('Main process: Starting comprehensive game search...');
  
  // 1. 同时从三个来源获取结果，不再互相排斥
  const [registryGames, logGames, defaultPathGames] = await Promise.all([
    findGamesFromRegistry(),
    findGamesFromPlayerLog(),
    findGamesFromDefaultPath()
  ]);

  console.log('Main process: Found games from registry:', registryGames);
  console.log('Main process: Found games from Player.log:', logGames);
  console.log('Main process: Found games from default paths:', defaultPathGames);

  // 2. 合并所有发现的游戏
  const allFound = [...registryGames, ...logGames, ...defaultPathGames];
  
  // 3. 智能去重与优先级过滤
  // 优先级：注册表路径 > 日志路径 > 磁盘扫描路径
  const gameMap = new Map();
  
  allFound.forEach(game => {
    if (!game.gameExe) return; // 必须有可执行文件才算找到
    
    const existing = gameMap.get(game.name);
    // 如果还没找到该游戏，或者当前找到的路径包含 gameExe (比只有根目录更优)
    if (!existing || (!existing.gameExe && game.gameExe)) {
      gameMap.set(game.name, game);
    }
  });

  const uniqueGames = Array.from(gameMap.values());

  // 4. 获取图标（先从缓存加载，再从文件获取并更新缓存）
  for (const game of uniqueGames) {
    // 先尝试从缓存加载图标
    game.iconBase64 = loadIconFromCache(game.name);
    
    // 如果缓存中没有，从文件获取
    if (!game.iconBase64) {
      if (game.gameExe) {
        try {
          game.iconBase64 = await getFileIconBase64(game.gameExe);
        } catch (e) {
          console.warn(`Failed to get icon for ${game.name}`, e);
        }
      } else if (game.launcherExe) {
        try {
          game.iconBase64 = await getFileIconBase64(game.launcherExe);
        } catch (e) {
          console.warn(`Failed to get icon for ${game.name}`, e);
        }
      }
    }
    
    // 计算游戏目录大小
    if (game.installRoot) {
      try {
        const sizeBytes = calculateDirectorySize(game.installRoot);
        game.size = formatFileSize(sizeBytes);
        console.log(`Main process: Calculated size for ${game.name}: ${game.size}`);
      } catch (e) {
        console.warn(`Failed to calculate size for ${game.name}`, e);
        game.size = '0 GB';
      }
    } else {
      game.size = '0 GB';
    }
    
    // 保存游戏信息到缓存
    saveGameToCache(game);
  }

  console.log(`Main process: Found ${uniqueGames.length} unique games.`);
  return uniqueGames;
}

// 存储游戏列表的全局变量
let cachedGames = [];

// IPC 处理游戏查找
ipcMain.handle('findGames', async (event) => {
  console.log('Main process: Finding games via IPC');
  try {
    // 优先使用缓存的游戏列表
    if (cachedGames.length > 0) {
      console.log('Main process: Using cached games');
      return cachedGames;
    }
    // 如果缓存为空，重新查找并缓存
    const games = await findAndCacheGames();
    return games;
  } catch (error) {
    console.error('Main process: Error finding games:', error);
    return [];
  }
});

// IPC 处理获取最后一次游玩日期
ipcMain.handle('getLastPlayedDate', async (event, gameType) => {
  console.log(`Main process: Getting last played date for ${gameType}`);
  try {
    const root = getLocalLowRoot();
    if (!root) return null;

    // 加入 Kuro Games 支持鸣潮
    const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i,
      wuthering: /Wuthering Waves|鸣潮/i
    };

    for (const vendor of vendors) {
      const vendorDir = path.join(root, vendor);
      if (!fs.existsSync(vendorDir)) continue;

      for (const sub of fs.readdirSync(vendorDir)) {
        if (!gamePatterns[gameType].test(sub)) continue;
        const logFile = path.join(vendorDir, sub, 'Player.log');
        if (!fs.existsSync(logFile)) continue;

        // 获取文件的最后修改时间作为最后一次游玩日期
        const stats = fs.statSync(logFile);
        const lastModified = stats.mtime;
        
        // 格式化为 YYYY-MM-DD 格式
        const formattedDate = lastModified.toISOString().split('T')[0];
        console.log(`Main process: Last played date for ${gameType}: ${formattedDate}`);
        return formattedDate;
      }
    }
    return null;
  } catch (error) {
    console.error('Main process: Error getting last played date:', error);
    return null;
  }
});

// 获取游戏缓存目录
function getGameCacheDir() {
  const appDataPath = app.getPath('userData');
  const gameCachePath = path.join(appDataPath, 'game_cache');
  if (!fs.existsSync(gameCachePath)) {
    fs.mkdirSync(gameCachePath, { recursive: true });
  }
  return gameCachePath;
}

// 保存游戏信息到缓存
function saveGameToCache(game) {
  try {
    const cacheDir = getGameCacheDir();
    const gameId = GAME_RULES.find(g => g.name === game.name)?.id || game.name;
    const cacheFile = path.join(cacheDir, `${gameId}.json`);
    const cacheData = {
      name: game.name,
      installRoot: game.installRoot,
      gameExe: game.gameExe,
      launcherExe: game.launcherExe,
      iconBase64: game.iconBase64,
      size: game.size,
      timestamp: Date.now()
    };
    fs.writeFileSync(cacheFile, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error saving game to cache:', error);
  }
}

// 从缓存加载游戏信息
function loadGamesFromCache() {
  try {
    const cacheDir = getGameCacheDir();
    const cacheFiles = fs.readdirSync(cacheDir).filter(file => file.endsWith('.json'));
    const games = [];
    
    for (const file of cacheFiles) {
      const cacheFile = path.join(cacheDir, file);
      const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      games.push(cacheData);
    }
    
    return games;
  } catch (error) {
    console.error('Error loading games from cache:', error);
    return [];
  }
}

// 游戏类型映射
const GAME_TYPE_MAP = {
  'genshin': '原神',
  'starrail': '崩坏：星穹铁道',
  'zenless': '绝区零',
  'wuthering': '鸣潮'
};

// 获取图标缓存目录
function getIconCacheDir() {
  const appDataPath = app.getPath('userData');
  const iconCachePath = path.join(appDataPath, 'icon_cache');
  if (!fs.existsSync(iconCachePath)) {
    fs.mkdirSync(iconCachePath, { recursive: true });
  }
  return iconCachePath;
}

// 从缓存加载图标（从 game_cache 目录）
function loadIconFromCache(gameName) {
  try {
    const cacheDir = getGameCacheDir();
    // 使用游戏ID而不是游戏名称来生成缓存文件名称，避免中文字符的问题
    const gameId = GAME_RULES.find(game => game.name === gameName)?.id || gameName;
    const cacheFile = path.join(cacheDir, `${gameId}.json`);
    if (fs.existsSync(cacheFile)) {
      const cacheData = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      return cacheData.iconBase64;
    }
  } catch (error) {
    console.error('Error loading icon from cache:', error);
  }
  return null;
}

// 查找并缓存所有游戏
async function findAndCacheGames() {
  try {
    // 首先从缓存加载游戏
    const cachedGamesFromDisk = loadGamesFromCache();
    console.log(`Main process: Loaded ${cachedGamesFromDisk.length} games from cache`);
    
    // 立即设置缓存变量为从磁盘加载的游戏
    if (cachedGamesFromDisk.length > 0) {
      cachedGames = cachedGamesFromDisk;
      console.log(`Main process: Using cached games initially`);
    }
    
    // 然后在后台查找并更新游戏
    const games = await findAllMiHoYoGames();
    console.log(`Main process: Found ${games.length} games from search`);
    
    // 更新缓存变量
    cachedGames = games;
    console.log(`Main process: Cached games updated with fresh search results`);
    return games;
  } catch (error) {
    console.error('Main process: Error finding games:', error);
    return [];
  }
}

// IPC 处理游戏启动
ipcMain.handle('launchGame', async (event, gameName) => {
  console.log(`Main process: Launching game: ${gameName}`);
  try {
    // 使用缓存的游戏列表
    let games = cachedGames;
    // 如果缓存为空，重新查找
    if (games.length === 0) {
      games = await findAndCacheGames();
    }
    
    // 尝试直接查找，或者通过映射查找
    let game = games.find(g => g.name === gameName);
    if (!game && GAME_TYPE_MAP[gameName]) {
      game = games.find(g => g.name === GAME_TYPE_MAP[gameName]);
    }
    
    if (!game) {
      throw new Error('游戏未找到');
    }
    
    const exePath = game.gameExe || game.launcherExe;
    if (!exePath) {
      throw new Error('游戏可执行文件未找到');
    }
    
    console.log(`Main process: Launching game from: ${exePath}`);
    
    // 启动游戏
    const { exec } = require('child_process');
    exec(`"${exePath}"`, (error, stdout, stderr) => {
      if (error) {
        console.error(`Main process: Error launching game: ${error.message}`);
      }
      if (stderr) {
        console.error(`Main process: Stderr: ${stderr}`);
      }
      if (stdout) {
        console.log(`Main process: Stdout: ${stdout}`);
      }
    });
    
    return { success: true, message: `游戏启动中: ${game.name}` };
  } catch (error) {
    console.error('Main process: Error launching game:', error);
    return { success: false, message: error.message };
  }
});

// 计算目录大小的函数
function calculateDirectorySize(dirPath) {
  let totalSize = 0;
  
  try {
    const files = fs.readdirSync(dirPath);
    
    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const stat = fs.statSync(filePath);
      
      if (stat.isFile()) {
        totalSize += stat.size;
      } else if (stat.isDirectory()) {
        totalSize += calculateDirectorySize(filePath);
      }
    }
  } catch (error) {
    console.error('Error calculating directory size:', error);
  }
  
  return totalSize;
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// IPC 处理打开游戏目录选择对话框
ipcMain.handle('openGameDirectoryDialog', async (event, gameType) => {
  console.log(`Main process: Opening game directory dialog for ${gameType}`);
  
  try {
    const { dialog } = require('electron');
    
    // 打开目录选择对话框
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: `选择${GAME_TYPE_MAP[gameType] || gameType}的安装目录`,
      defaultPath: process.env.USERPROFILE
    });
    
    if (result.canceled) {
      return { success: false, path: null };
    }
    
    const selectedPath = result.filePaths[0];
    console.log(`Main process: Selected game directory: ${selectedPath}`);
    
    // 验证选择的目录是否包含游戏可执行文件
    const gameName = GAME_TYPE_MAP[gameType] || gameType;
    const gameRule = GAME_RULES.find(rule => rule.name === gameName || rule.id === gameType);
    
    if (gameRule) {
      let foundExe = null;
      for (const subDir of gameRule.possibleSubDirs) {
        for (const exeName of gameRule.exeNames) {
          const exePath = path.join(selectedPath, subDir, exeName);
          if (fs.existsSync(exePath)) {
            foundExe = exePath;
            break;
          }
        }
        if (foundExe) break;
      }
      
      if (foundExe) {
        // 获取游戏图标
        const iconBase64 = await getFileIconBase64(foundExe);
        
        // 计算游戏目录大小
        const sizeBytes = calculateDirectorySize(selectedPath);
        const formattedSize = formatFileSize(sizeBytes);
        
        // 更新缓存的游戏列表
        const updatedGame = {
          name: gameRule.name,
          installRoot: selectedPath,
          size: formattedSize,
          gameExe: foundExe,
          launcherExe: fs.existsSync(path.join(selectedPath, 'launcher.exe')) ? path.join(selectedPath, 'launcher.exe') : null,
          iconBase64: iconBase64
        };
        
        // 替换缓存中的游戏
        const gameIndex = cachedGames.findIndex(g => g.name === gameRule.name);
        if (gameIndex >= 0) {
          cachedGames[gameIndex] = updatedGame;
        } else {
          cachedGames.push(updatedGame);
        }
        
        // 保存游戏信息到缓存
        saveGameToCache(updatedGame);
        
        console.log(`Main process: Updated game in cache: ${updatedGame.name} at ${updatedGame.gameExe}`);
        return { success: true, path: selectedPath, iconBase64: iconBase64 };
      } else {
        return { success: false, path: selectedPath, message: '所选目录中未找到游戏可执行文件' };
      }
    } else {
      return { success: false, path: selectedPath, message: '不支持的游戏类型' };
    }
  } catch (error) {
    console.error('Main process: Error opening game directory dialog:', error);
    return { success: false, path: null, message: error.message };
  }
});

// IPC 处理玩家数据存储
ipcMain.handle('savePlayerData', async (event, { uid, game, data }) => {
  console.log(`Main process: Saving player data for ${game} ${uid}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return false;
  }
  
  try {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO players (uid, game, data, timestamp, ttl)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    stmt.run(uid, game, JSON.stringify(data), Date.now(), data.ttl || 3600);
    console.log(`Main process: Saved player data to database`);
    return true;
  } catch (error) {
    console.error(`Main process: Error saving player data:`, error);
    return false;
  }
});

// IPC 处理玩家数据读取
ipcMain.handle('getPlayerData', async (event, { uid, game }) => {
  console.log(`Main process: Getting player data for ${game} ${uid}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return null;
  }
  
  try {
    const stmt = db.prepare(`
      SELECT data, timestamp, ttl FROM players WHERE uid = ? AND game = ?
    `);
    
    const result = stmt.get(uid, game);
    if (!result) {
      console.log(`Main process: Player data not found in database`);
      return null;
    }
    
    const { data, timestamp, ttl } = result;
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      const deleteStmt = db.prepare(`
        DELETE FROM players WHERE uid = ? AND game = ?
      `);
      deleteStmt.run(uid, game);
      console.log(`Main process: Player data expired`);
      return null;
    }
    
    console.log(`Main process: Loaded player data from database`);
    return JSON.parse(data);
  } catch (error) {
    console.error(`Main process: Error getting player data:`, error);
    return null;
  }
});

// IPC 处理抽卡记录存储
ipcMain.handle('saveGachaRecords', async (event, { uid, game, records }) => {
  console.log(`Main process: Saving gacha records for ${game} ${uid}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return false;
  }
  
  try {
    // 开始事务
    db.transaction(() => {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO gacha_records (
          uid, game, record_id, time, name, type, rarity, pity, 
          is_new, is_limited, item_id, gacha_type, rank_type, gacha_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      for (const record of records) {
        stmt.run(
          uid, game, record.id, record.time, record.name, record.type, record.rarity,
          record.pity, record.isNew ? 1 : 0, record.isLimited ? 1 : 0, record.item_id,
          record.gacha_type, record.rank_type, record.gacha_id
        );
      }
    })();
    
    console.log(`Main process: Saved gacha records to database`);
    return true;
  } catch (error) {
    console.error(`Main process: Error saving gacha records:`, error);
    return false;
  }
});

// IPC 处理抽卡记录读取
ipcMain.handle('getGachaRecords', async (event, { uid, game }) => {
  console.log(`Main process: Getting gacha records for ${game} ${uid}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return [];
  }
  
  try {
    const stmt = db.prepare(`
      SELECT 
        record_id as id, time, name, type, rarity, pity, 
        is_new as isNew, is_limited as isLimited, item_id, 
        gacha_type, rank_type, gacha_id, uid
      FROM gacha_records 
      WHERE uid = ? AND game = ? 
      ORDER BY time ASC
    `);
    
    const records = stmt.all(uid, game);
    
    // 转换 isNew 和 isLimited 为布尔值
    const result = records.map(record => ({
      ...record,
      isNew: Boolean(record.isNew),
      isLimited: Boolean(record.isLimited)
    }));
    
    console.log(`Main process: Loaded ${result.length} gacha records from database`);
    return result;
  } catch (error) {
    console.error(`Main process: Error getting gacha records:`, error);
    return [];
  }
});

// IPC 处理角色数据存储
ipcMain.handle('saveCharacterData', async (event, { uid, game, characterId, data }) => {
  console.log(`Main process: Saving character data for ${game} ${uid} character ${characterId}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return false;
  }
  
  try {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO characters (uid, game, character_id, data, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    stmt.run(uid, game, characterId, JSON.stringify(data), Date.now());
    console.log(`Main process: Saved character data to database`);
    return true;
  } catch (error) {
    console.error(`Main process: Error saving character data:`, error);
    return false;
  }
});

// IPC 处理角色数据读取
ipcMain.handle('getCharacterData', async (event, { uid, game, characterId }) => {
  console.log(`Main process: Getting character data for ${game} ${uid} character ${characterId}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return null;
  }
  
  try {
    const stmt = db.prepare(`
      SELECT data, timestamp FROM characters WHERE uid = ? AND game = ? AND character_id = ?
    `);
    
    const result = stmt.get(uid, game, characterId);
    if (!result) {
      console.log(`Main process: Character data not found in database`);
      return null;
    }
    
    console.log(`Main process: Loaded character data from database`);
    return JSON.parse(result.data);
  } catch (error) {
    console.error(`Main process: Error getting character data:`, error);
    return null;
  }
});

// IPC 处理获取所有角色数据
ipcMain.handle('getAllCharacters', async (event, { uid, game }) => {
  console.log(`Main process: Getting all characters for ${game} ${uid}`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return [];
  }
  
  try {
    const stmt = db.prepare(`
      SELECT character_id, data, timestamp FROM characters WHERE uid = ? AND game = ?
    `);
    
    const results = stmt.all(uid, game);
    
    // 转换数据格式
    const characters = results.map(row => ({
      characterId: row.character_id,
      data: JSON.parse(row.data),
      timestamp: row.timestamp
    }));
    
    console.log(`Main process: Loaded ${characters.length} characters from database`);
    return characters;
  } catch (error) {
    console.error(`Main process: Error getting all characters:`, error);
    return [];
  }
});

// IPC 处理数据库状态
ipcMain.handle('getDatabaseStatus', async (event) => {
  console.log(`Main process: Getting database status`);
  
  if (!db) {
    console.error(`Main process: Database not initialized`);
    return {
      playerCount: 0,
      characterCount: 0,
      gachaRecordCount: 0,
      gameStats: {}
    };
  }
  
  try {
    // 获取玩家数量
    const playerCountStmt = db.prepare(`SELECT COUNT(*) as count FROM players`);
    const playerCount = playerCountStmt.get().count;
    
    // 获取角色数量
    const characterCountStmt = db.prepare(`SELECT COUNT(*) as count FROM characters`);
    const characterCount = characterCountStmt.get().count;
    
    // 获取抽卡记录数量
    const gachaCountStmt = db.prepare(`SELECT COUNT(*) as count FROM gacha_records`);
    const gachaRecordCount = gachaCountStmt.get().count;
    
    // 获取每个游戏的统计
    const gameStatsStmt = db.prepare(`
      SELECT game, COUNT(DISTINCT uid) as players, COUNT(*) as records
      FROM gacha_records
      GROUP BY game
    `);
    const gameStatsResult = gameStatsStmt.all();
    
    const gameStats = {};
    gameStatsResult.forEach(row => {
      gameStats[row.game] = {
        players: row.players,
        records: row.records
      };
    });
    
    return {
      playerCount,
      characterCount,
      gachaRecordCount,
      gameStats
    };
  } catch (error) {
    console.error(`Main process: Error getting database status:`, error);
    return {
      playerCount: 0,
      characterCount: 0,
      gachaRecordCount: 0,
      gameStats: {}
    };
  }
});

// 写入预加载脚本文件
function createPreloadScript() {
  const preloadContent = `
  const { ipcRenderer, shell } = require('electron');

  // 暴露 ipcRenderer 和 shell 到全局对象
  window.ipcRenderer = ipcRenderer;
  window.electron = {
    ipcRenderer,
    shell
  };
  `;
  
  const preloadPath = path.join(__dirname, 'preload.js');
  fs.writeFileSync(preloadPath, preloadContent);
  return preloadPath;
}

function createWindow() {
  console.log('Creating window...');
  try {
    const preloadPath = createPreloadScript();
    console.log('Preload script created at:', preloadPath);
    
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
    
    console.log('Creating BrowserWindow...');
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
    console.log('BrowserWindow created');

    // 在开发环境中加载 Vite 开发服务器
    // 在生产环境中加载构建后的文件
    const isDev = process.env.NODE_ENV !== 'production';
    console.log('Is dev:', isDev);
    
    if (isDev) {
      console.log('Loading from http://localhost:5173');
      mainWindow.loadURL('http://localhost:5173');
      console.log('URL loaded, opening dev tools...');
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
      console.log('Window shown');
    });
    
    mainWindow.webContents.on('did-fail-load', function (event, errorCode, errorDescription) {
      console.log('Failed to load:', errorCode, errorDescription);
    });
    
    mainWindow.webContents.on('did-finish-load', function () {
      console.log('Finished loading');
    });
    
    mainWindow.webContents.on('console-message', function (event, level, message) {
      console.log('Renderer console:', message);
    });
  } catch (error) {
    console.error('Error creating window:', error);
  }
}

app.whenReady().then(() => {
  // 初始化数据库
  initDatabase();
  
  // 立即创建窗口，不等待游戏查找完成
  createWindow();
  
  // 在后台查找并缓存所有游戏
  findAndCacheGames().catch((error) => {
    console.error('Main process: Error finding games:', error);
  });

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