import { ipcMain } from 'electron';
import gameScannerService from '../services/GameScannerService.js';
import scraperService from '../services/ScraperService.js';
import databaseService from '../services/DatabaseService.js';
import logger from '../utils/Logger.js';
import os from 'os';
import path from 'path';
import fs from 'fs';
import https from 'https';
import http from 'http';

class IPCController {
  constructor() {
    this.cachedGames = [];
    this.setupIPCListeners();
  }

  /**
   * 设置IPC监听器
   */
  setupIPCListeners() {
    // 游戏查找
    ipcMain.handle('findGames', this.handleFindGames.bind(this));
    
    // 游戏启动
    ipcMain.handle('launchGame', this.handleLaunchGame.bind(this));
    
    // 游戏目录选择
    ipcMain.handle('openGameDirectoryDialog', this.handleOpenGameDirectoryDialog.bind(this));
    
    // 抽卡URL获取
    ipcMain.handle('getGachaUrl', this.handleGetGachaUrl.bind(this));
    
    // 抽卡记录获取
    ipcMain.handle('fetchGachaPage', this.handleFetchGachaPage.bind(this));
    
    // Banner图片获取
    ipcMain.handle('fetchGameBanner', this.handleFetchGameBanner.bind(this));
    
    // 游戏图标获取
    ipcMain.handle('fetchGameIcon', this.handleFetchGameIcon.bind(this));
    
    // 数据库操作
    ipcMain.handle('savePlayerData', this.handleSavePlayerData.bind(this));
    ipcMain.handle('getPlayerData', this.handleGetPlayerData.bind(this));
    ipcMain.handle('saveGachaRecords', this.handleSaveGachaRecords.bind(this));
    ipcMain.handle('getGachaRecords', this.handleGetGachaRecords.bind(this));
  }

  /**
   * 处理游戏查找请求
   */
  async handleFindGames() {
    try {
      logger.info('IPC: Finding games via IPC');
      
      // 优先使用缓存的游戏列表
      if (this.cachedGames.length > 0) {
        logger.info('IPC: Using cached games');
        return this.cachedGames;
      }
      
      // 尝试从缓存加载
      const cachedGames = await gameScannerService.loadGamesFromCache();
      if (cachedGames.length > 0) {
        this.cachedGames = cachedGames;
        logger.info('IPC: Loaded games from cache');
        return cachedGames;
      }
      
      // 如果缓存为空，重新查找并缓存
      const games = await gameScannerService.scanAllGames();
      this.cachedGames = games;
      return games;
    } catch (error) {
      logger.error('IPC: Error finding games:', error);
      return [];
    }
  }

  /**
   * 处理抽卡URL获取请求
   */
  async handleGetGachaUrl(event, gameType) {
    logger.info(`IPC: Getting gacha URL for ${gameType}`);
    
    try {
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
        logger.info(`IPC: Looking for ${gameType} install path`);
        return getGameInstallPathFromLog(gameType);
      }

      // 从缓存文件 data_2 提取 URL
      function getUrlFromCache(gameType) {
        logger.info(`IPC: Getting URL from cache for ${gameType}`);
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
        logger.info(`IPC: Getting URL from log for ${gameType}`);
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
          logger.info(`IPC: game_biz: ${gameBiz}`);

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
          logger.error(`IPC: Invalid URL format: ${rawUrl}`, err);
          throw new Error('Invalid URL format or unsupported game_biz');
        }
      }



      // 从 Player.log 中查找游戏安装目录
      function getGameInstallPathFromLog(gameType) {
        logger.info(`IPC: Looking for ${gameType} install path from Player.log`);
        const root = getLocalLowRoot();
        if (!root) return null;

        const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games', 'Hypergryph'];
        const gamePatterns = {
          starrail: /StarRail|崩坏：星穹铁道/i,
          zenless: /ZenlessZoneZero|绝区零/i,
          genshin: /Genshin Impact|原神/i,
          wuthering: /Wuthering Waves|鸣潮/i,
          endfield: /Endfield|明日方舟*终末地/i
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
              case 'endfield':
                // 明日方舟终末地日志匹配
                regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?ArknightsEndfield_Data)[\\/]/i;
                break;
              default:
                return null;
            }

            const match = content.match(regex);
            if (match && match[1]) {
              logger.info(`IPC: Found game install path from log: ${match[1]}`);
              return match[1] + path.sep;
            }
          }
        }
        return null;
      }

      // 获取并 sanitize 基础 URL
      function getGachaUrl(gameType) {
        const raw = getUrlFromCache(gameType) || getUrlFromLog(gameType);
        if (!raw) {
          throw new Error('无法提取抽卡记录 URL');
        }
        return sanitizeUrl(raw);
      }

      const url = getGachaUrl(gameType);
      logger.info(`IPC: Got gacha URL: ${url}`);
      return url;
    } catch (error) {
      logger.error(`IPC: Error getting gacha URL:`, error);
      throw error;
    }
  }

  /**
   * 处理抽卡记录获取请求
   */
  async handleFetchGachaPage(event, url) {
    logger.info(`IPC: Fetching gacha page: ${url}`);
    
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
            logger.info(`IPC: Received response with retcode: ${response.retcode}`);
            resolve(response);
          } catch (error) {
            logger.error(`IPC: Error parsing response:`, error);
            reject(new Error('Error parsing response'));
          }
        });
      }).on('error', (error) => {
        logger.error(`IPC: Network error:`, error);
        reject(new Error(`Network error: ${error.message}`));
      });
    });
  }

  /**
   * 处理Banner图片获取请求
   */
  async handleFetchGameBanner(event, gameType) {
    try {
      logger.info(`IPC: Fetching banner for ${gameType}`);
      const bannerUrl = await scraperService.fetchGameBanner(gameType);
      logger.info(`IPC: Got banner URL: ${bannerUrl}`);
      return bannerUrl;
    } catch (error) {
      logger.error(`IPC: Error fetching banner:`, error);
      return null;
    }
  }

  /**
   * 处理保存玩家数据请求
   */
  async handleSavePlayerData(event, uid, game, data, ttl) {
    try {
      logger.info(`IPC: Saving player data for ${game} uid: ${uid}`);
      const result = databaseService.savePlayerData(uid, game, data, ttl);
      return result;
    } catch (error) {
      logger.error(`IPC: Error saving player data:`, error);
      return false;
    }
  }

  /**
   * 处理获取玩家数据请求
   */
  async handleGetPlayerData(event, uid, game) {
    try {
      logger.info(`IPC: Getting player data for ${game} uid: ${uid}`);
      const data = databaseService.getPlayerData(uid, game);
      return data;
    } catch (error) {
      logger.error(`IPC: Error getting player data:`, error);
      return null;
    }
  }

  /**
   * 处理保存抽卡记录请求
   */
  async handleSaveGachaRecords(event, uid, game, records) {
    try {
      logger.info(`IPC: Saving ${records.length} gacha records for ${game} uid: ${uid}`);
      const result = databaseService.saveGachaRecords(uid, game, records);
      return result;
    } catch (error) {
      logger.error(`IPC: Error saving gacha records:`, error);
      return false;
    }
  }

  /**
   * 处理获取抽卡记录请求
   */
  async handleGetGachaRecords(event, uid, game, limit) {
    try {
      logger.info(`IPC: Getting gacha records for ${game} uid: ${uid}`);
      const records = databaseService.getGachaRecords(uid, game, limit);
      return records;
    } catch (error) {
      logger.error(`IPC: Error getting gacha records:`, error);
      return [];
    }
  }

  /**
   * 处理游戏启动请求
   */
  async handleLaunchGame(event, gameType) {
    logger.info(`IPC: Launching game: ${gameType}`);
    try {
      const result = await gameScannerService.launchGame(gameType);
      logger.info(`IPC: Game launch result: ${result.success} - ${result.message}`);
      return result;
    } catch (error) {
      logger.error('IPC: Error launching game:', error);
      return { success: false, message: `启动游戏失败: ${error.message}` };
    }
  }

  /**
   * 处理打开游戏目录选择对话框请求
   */
  async handleOpenGameDirectoryDialog(event, gameType) {
    logger.info(`IPC: Opening game directory dialog for: ${gameType}`);
    try {
      const result = await gameScannerService.openGameDirectoryDialog(gameType);
      logger.info(`IPC: Game directory dialog result: ${result.success} - ${result.message || result.path}`);
      return result;
    } catch (error) {
      logger.error('IPC: Error opening game directory dialog:', error);
      return { success: false, message: `打开目录选择对话框失败: ${error.message}` };
    }
  }

  /**
   * 处理游戏图标获取请求
   */
  async handleFetchGameIcon(event, gameType) {
    logger.info(`IPC: Fetching game icon for ${gameType}`);
    try {
      // 尝试从缓存加载游戏信息
      const cachedGames = await gameScannerService.loadGamesFromCache();
      if (cachedGames.length > 0) {
        const game = cachedGames.find(g => {
          if (gameType === 'genshin' && g.name === '原神') return true;
          if (gameType === 'starrail' && g.name === '崩坏：星穹铁道') return true;
          if (gameType === 'zenless' && g.name === '绝区零') return true;
          if (gameType === 'wuthering' && g.name === '鸣潮') return true;
          if (gameType === 'endfield' && g.name === '明日方舟：终末地') return true;
          return false;
        });
        if (game && game.iconBase64) {
          logger.info(`IPC: Found game icon for ${gameType} in cache`);
          return game.iconBase64;
        }
      }
      
      // 如果缓存中没有，重新扫描游戏
      const games = await gameScannerService.scanAllGames();
      const game = games.find(g => {
        if (gameType === 'genshin' && g.name === '原神') return true;
        if (gameType === 'starrail' && g.name === '崩坏：星穹铁道') return true;
        if (gameType === 'zenless' && g.name === '绝区零') return true;
        if (gameType === 'wuthering' && g.name === '鸣潮') return true;
        if (gameType === 'endfield' && g.name === '明日方舟：终末地') return true;
        return false;
      });
      if (game && game.iconBase64) {
        logger.info(`IPC: Found game icon for ${gameType} after scanning`);
        return game.iconBase64;
      }
      
      logger.info(`IPC: No game icon found for ${gameType}`);
      return null;
    } catch (error) {
      logger.error(`IPC: Error fetching game icon:`, error);
      return null;
    }
  }

  /**
   * 清理缓存
   */
  clearCache() {
    this.cachedGames = [];
    logger.info('IPC: Cache cleared');
  }
}

// 导出单例实例
export default new IPCController();