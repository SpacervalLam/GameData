import path from 'path';
import fs from 'fs';
import os from 'os';
import Registry from 'winreg';
import pkg from 'electron';
const { app, dialog } = pkg;
import { spawn } from 'child_process';
import { GAME_RULES, GAME_PATTERNS, REGISTRY_LOCATIONS, COMMON_DRIVES, COMMON_DIRS, COMMON_SUB_DIRS, GAME_VENDORS } from '../config/constants.js';
import FileSystemUtils from '../utils/FileSystem.js';
import logger from '../utils/Logger.js';

class GameScannerService {
  constructor() {
    this.gameMap = new Map();
  }

  /**
   * 智能扫描主入口
   */
  async scanAllGames() {
    logger.info('Starting comprehensive game search...');
    
    // 并行执行所有扫描策略
    const [registryGames, logGames, diskGames] = await Promise.all([
      this.scanRegistry(),
      this.scanPlayerLogs(),
      this.scanDefaultPaths()
    ]);

    logger.debug('Registry games found:', registryGames.length);
    logger.debug('Log games found:', logGames.length);
    logger.debug('Disk games found:', diskGames.length);

    // 合并并去重逻辑 (基于优先级逻辑)
    this._mergeResults(registryGames, 0);
    this._mergeResults(logGames, 1);
    this._mergeResults(diskGames, 2);

    const uniqueGames = Array.from(this.gameMap.values());
    logger.debug('Unique games found:', uniqueGames.length);
    logger.debug('Unique games:', uniqueGames);
    
    await this._enrichGameData(uniqueGames);

    logger.info(`Found ${uniqueGames.length} unique games.`);
    return uniqueGames;
  }

  /**
   * 从注册表扫描游戏
   */
  async scanRegistry() {
    logger.info('Finding games from registry');
    const foundGames = [];

    // 异步检查路径是否存在
    const checkPathExists = async (path) => {
      try {
        if (!path || path === '.' || path === './' || path === '.\\') {
          return false;
        }
        await fs.promises.access(path, fs.constants.F_OK);
        return true;
      } catch (err) {
        logger.warn(`Install location inaccessible: ${path}`, err ? err.message : 'Unknown error');
        return false;
      }
    };

    for (const regConfig of REGISTRY_LOCATIONS) {
      try {
        // 获取注册表项下所有子项
        const items = await new Promise((resolve, reject) => {
          const reg = new Registry({ hive: Registry[regConfig.hive], key: regConfig.key });
          reg.keys((err, result) => err ? reject(err) : resolve(result));
        });

        // 遍历每个子项匹配游戏
        for (const item of items) {
          // 对于 miHoYo 和 Hypergryph 这样的厂商注册表，需要递归检查子项
          if (item.key.includes('miHoYo') || item.key.includes('Hypergryph') || item.key.includes('Arknights')) {
            try {
              // 获取子项的子项
              const subItems = await new Promise((resolve) => {
                item.keys((err, result) => err ? resolve([]) : resolve(result));
              });
              
              // 遍历子项的子项
              for (const subItem of subItems) {
                const subItemValues = await new Promise((resolve) => {
                  subItem.values((err, values) => err ? resolve([]) : resolve(values));
                });
                
                // 转为键值对方便读取
                const subValueMap = Object.fromEntries(
                  subItemValues.map(v => [v.name.toLowerCase(), String(v.value)])
                );
                
                // 尝试从子项中提取路径信息
                let installLocation = subValueMap.installlocation || subValueMap.instpath || subValueMap.path || '';
                
                // 扩展匹配字段
                const subDisplayValues = [subItem.key.split('\\').pop()];
                
                // 检查是否有游戏相关的路径
                if (installLocation) {
                  const normalizedInstallLoc = path.normalize(installLocation);
                  if (await checkPathExists(normalizedInstallLoc)) {
                    for (const game of GAME_RULES) {
                      // 匹配游戏关键字
                      const isMatch = game.registryKeywords.some(keyword =>
                        subDisplayValues.some(val => val.includes(keyword)) ||
                        subValueMap.displayname?.includes(keyword) ||
                        subValueMap.productname?.includes(keyword)
                      );
                      
                      if (isMatch) {
                        // 探测可执行文件
                        let foundExe = null;
                        for (const subDir of game.possibleSubDirs) {
                          for (const exeName of game.exeNames) {
                            const checkPath = path.join(normalizedInstallLoc, subDir, exeName);
                            if (await checkPathExists(checkPath)) {
                              foundExe = checkPath;
                              break;
                            }
                          }
                          if (foundExe) break;
                        }

                        const launcherPath = path.join(normalizedInstallLoc, 'launcher.exe');
                        const hasLauncher = await checkPathExists(launcherPath);

                        if (foundExe || hasLauncher) {
                          foundGames.push({
                            name: game.name,
                            installRoot: normalizedInstallLoc,
                            launcherExe: hasLauncher ? launcherPath : null,
                            gameExe: foundExe,
                            source: 'registry'
                          });
                          logger.info(`Found game ${game.name} from Registry at ${foundExe || normalizedInstallLoc}`);
                        }
                      }
                    }
                  }
                }
              }
            } catch (err) {
              logger.warn('Error accessing subkeys:', err.message);
            }
          }
          
          // 处理常规注册表项
          const itemValues = await new Promise((resolve) => {
            item.values((err, values) => err ? resolve([]) : resolve(values));
          });

          // 转为键值对方便读取，统一转为字符串处理类型异常
          const valueMap = Object.fromEntries(
            itemValues.map(v => [v.name.toLowerCase(), String(v.value)])
          );

          // 扩展匹配的 value 字段（不止 displayName）
          const matchFields = ['displayname', 'productname', 'appname', 'name'];
          const displayValues = matchFields.map(field => valueMap[field] || '').filter(Boolean);
          
          // 从注册表项路径中提取游戏名称作为备用匹配字段
          const keyName = item.key.split('\\').pop();
          if (keyName) {
            displayValues.push(keyName);
          }
          
          // 匹配游戏规则 - 支持多种大小写形式的路径字段
          let installLocation = valueMap.installlocation || valueMap.instpath || valueMap.installpath || valueMap.path || '';
          
          // 尝试从 UninstallString 提取安装路径
          if (!installLocation && valueMap.uninstallstring) {
            const uninstallPath = valueMap.uninstallstring;
            // 从卸载路径中提取安装目录
            // 移除 uninstall.exe 部分
            if (uninstallPath.includes('uninstall.exe')) {
              installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninstall.exe')).trim();
            } else if (uninstallPath.includes('uninst.exe')) {
              installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninst.exe')).trim();
            }
            // 移除引号
            installLocation = installLocation.replace(/^["']|['"]$/g, '');
          }
          
          // 移除路径末尾的斜杠
          installLocation = installLocation.replace(/[\\/]$/, '');
          
          // 标准化路径，处理末尾斜杠/混合斜杠
          const normalizedInstallLoc = path.normalize(installLocation);
          
          // 检查路径是否存在（异步）
          if (!normalizedInstallLoc || !(await checkPathExists(normalizedInstallLoc))) continue;

          for (const game of GAME_RULES) {
            // 使用多个字段进行匹配，提高匹配率
            const isMatch = game.registryKeywords.some(keyword =>
              displayValues.some(val => val.includes(keyword))
            );
            
            if (!isMatch) {
              logger.debug(`No registry keyword match for ${displayValues.join(', ')} (game: ${game.name})`);
              continue;
            }

            // 核心改进：顺藤摸瓜
            // 在注册表提供的目录下，精准探测可能的 exe
            let foundExe = null;
            for (const subDir of game.possibleSubDirs) {
              for (const exeName of game.exeNames) {
                const checkPath = path.join(normalizedInstallLoc, subDir, exeName);
                if (await checkPathExists(checkPath)) {
                  foundExe = checkPath;
                  break;
                }
              }
              if (foundExe) break;
            }

            const launcherPath = path.join(normalizedInstallLoc, 'launcher.exe');
            const hasLauncher = await checkPathExists(launcherPath);

            if (foundExe || hasLauncher) {
              foundGames.push({
                name: game.name,
                installRoot: normalizedInstallLoc,
                launcherExe: hasLauncher ? launcherPath : null,
                gameExe: foundExe,
                source: 'registry'
              });
              logger.info(`Found game ${game.name} from Registry at ${foundExe || normalizedInstallLoc}`);
            }
          }
        }
      } catch (err) {
        logger.warn('Failed to read registry branch', err);
        continue;
      }
    }

    // 去重时优先保留有 gameExe 的项，而非最后一个
    const uniqueGamesMap = new Map();
    foundGames.forEach(item => {
      const existing = uniqueGamesMap.get(item.name);
      // 优先级：有 gameExe > 仅 launcher > 无 exe
      if (!existing || (item.gameExe && !existing.gameExe)) {
        uniqueGamesMap.set(item.name, item);
      }
    });
    
    return Array.from(uniqueGamesMap.values());
  }

  /**
   * 从Player.log扫描游戏
   */
  async scanPlayerLogs() {
    logger.info('Finding games from Player.log (fallback)');
    const foundGames = [];
    
    for (const [gameType, gameInfo] of Object.entries(GAME_PATTERNS)) {
      const installPath = this._extractPathFromLog(gameType, gameInfo.logRegex);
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
            launcherExe: null,
            source: 'log'
          });
          logger.info(`Found ${gameInfo.name} via Player.log fallback: ${exePath}`);
        }
      }
    }
    
    return foundGames;
  }

  /**
   * 从默认路径扫描游戏
   */
  async scanDefaultPaths() {
    logger.info('Finding games from default paths (intelligent scan)');
    const foundGames = [];
    
    for (const drive of COMMON_DRIVES) {
      for (const dir of COMMON_DIRS) {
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
            // 组合 COMMON_SUB_DIRS 和游戏特定的 possibleSubDirs
            const allSubDirs = new Set([...COMMON_SUB_DIRS, ...game.possibleSubDirs]);
            
            for (const sub of allSubDirs) {
              for (const exeName of game.exeNames) {
                const exePath = path.join(root, sub, exeName);
                
                if (fs.existsSync(exePath)) {
                  // 对于明日方舟：终末地，使用可执行文件所在的目录作为安装根目录
                  // 而不是搜索的根目录
                  let installRootPath = root;
                  
                  // 计算可执行文件所在的目录
                  const exeDir = path.dirname(exePath);
                  
                  // 对于明日方舟：终末地，使用实际的游戏目录作为 installRoot
                  if (game.id === 'endfield') {
                    installRootPath = exeDir;
                  }
                  
                  foundGames.push({
                    name: game.name,
                    installRoot: installRootPath,
                    launcherExe: fs.existsSync(path.join(installRootPath, 'launcher.exe')) ? path.join(installRootPath, 'launcher.exe') : null,
                    gameExe: exePath,
                    source: 'defaultPath'
                  });
                  logger.info(`Found game ${game.name} intelligently at ${exePath}, install root: ${installRootPath}`);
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

  /**
   * 从日志中提取游戏安装路径
   */
  _extractPathFromLog(gameType, logRegex) {
    const root = this._getLocalLowRoot();
    if (!root) return null;

    for (const vendor of GAME_VENDORS) {
      const vendorDir = path.join(root, vendor);
      if (!fs.existsSync(vendorDir)) continue;

      for (const sub of fs.readdirSync(vendorDir)) {
        if (!GAME_PATTERNS[gameType].regex.test(sub)) continue;
        const logFile = path.join(vendorDir, sub, 'Player.log');
        if (!fs.existsSync(logFile)) continue;

        const content = fs.readFileSync(logFile, 'utf-8');
        const match = content.match(logRegex);
        if (match && match[1]) {
          logger.info(`Found game install path from log: ${match[1]}`);
          return match[1] + path.sep;
        }
      }
    }
    return null;
  }

  /**
   * 获取LocalLow目录
   */
  _getLocalLowRoot() {
    const home = os.homedir();
    if (process.platform === 'win32') {
      return path.join(home, 'AppData', 'LocalLow');
    } else if (process.platform === 'darwin') {
      return path.join(home, 'Library', 'Logs');
    }
    return null;
  }

  /**
   * 合并扫描结果
   */
  _mergeResults(games, priority) {
    games.forEach(game => {
      if (!game.gameExe) return; // 必须有可执行文件才算找到
      
      const existing = this.gameMap.get(game.name);
      // 如果还没找到该游戏，或者当前游戏的优先级更高
      if (!existing || (game.source && existing.source && this._getSourcePriority(game.source) < this._getSourcePriority(existing.source))) {
        this.gameMap.set(game.name, game);
      }
    });
  }

  /**
   * 获取来源优先级
   */
  _getSourcePriority(source) {
    const priorityMap = {
      'registry': 0,
      'log': 1,
      'defaultPath': 2
    };
    return priorityMap[source] || 999;
  }

  /**
   * 丰富游戏数据：并发获取图标和计算容量
   */
  async _enrichGameData(games) {
    // 使用 Promise.all 并发处理所有 IO 密集型操作
    await Promise.all(games.map(async (game) => {
      const exeForIcon = game.gameExe || game.launcherExe;
      
      // 并发执行图标提取和容量计算
      const [iconBase64, sizeBytes] = await Promise.all([
        exeForIcon ? FileSystemUtils.getFileIconBase64(exeForIcon) : Promise.resolve(null),
        game.installRoot ? FileSystemUtils.calculateDirectorySizeAsync(game.installRoot) : Promise.resolve(0)
      ]);

      game.iconBase64 = iconBase64;
      game.size = FileSystemUtils.formatFileSize(sizeBytes || 0);
      
      // 保存游戏信息到缓存
      await this._saveGameToCache(game);
    }));
  }

  /**
   * 清除游戏缓存
   */
  clearGameCache() {
    try {
      const cacheDir = path.join(app.getPath('userData'), 'game_cache');
      if (fs.existsSync(cacheDir)) {
        const files = fs.readdirSync(cacheDir);
        files.forEach(file => {
          if (file.endsWith('.json')) {
            const filePath = path.join(cacheDir, file);
            fs.unlinkSync(filePath);
          }
        });
        logger.info('Game cache cleared');
      }
    } catch (error) {
      logger.warn('Error clearing game cache:', error);
    }
  }

  /**
   * 保存游戏信息到缓存
   */
  async _saveGameToCache(game) {
    try {
      const cacheDir = path.join(app.getPath('userData'), 'game_cache');
      await FileSystemUtils.ensureDirectoryExists(cacheDir);
      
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
      await FileSystemUtils.writeFile(cacheFile, JSON.stringify(cacheData));
    } catch (error) {
      logger.warn('Error saving game to cache:', error);
    }
  }

  /**
   * 从缓存加载游戏信息
   */
  async loadGamesFromCache() {
    try {
      const cacheDir = path.join(app.getPath('userData'), 'game_cache');
      if (!fs.existsSync(cacheDir)) return [];
      
      const cacheFiles = fs.readdirSync(cacheDir).filter(file => file.endsWith('.json'));
      const games = [];
      
      for (const file of cacheFiles) {
        const cacheFile = path.join(cacheDir, file);
        const content = await FileSystemUtils.readFile(cacheFile);
        if (content) {
          try {
            const cacheData = JSON.parse(content);
            games.push(cacheData);
          } catch (error) {
            logger.warn('Error parsing cache file:', error);
          }
        }
      }
      
      logger.info(`Loaded ${games.length} games from cache`);
      return games;
    } catch (error) {
      logger.warn('Error loading games from cache:', error);
      return [];
    }
  }

  /**
   * 清理过期的游戏缓存
   */
  async cleanExpiredGameCache(days = 7) {
    try {
      const cacheDir = path.join(app.getPath('userData'), 'game_cache');
      if (!fs.existsSync(cacheDir)) return;
      
      const files = fs.readdirSync(cacheDir);
      const now = Date.now();
      const maxAge = days * 24 * 60 * 60 * 1000;
      
      for (const file of files) {
        const filePath = path.join(cacheDir, file);
        const stat = fs.statSync(filePath);
        if (now - stat.mtime.getTime() > maxAge) {
          await FileSystemUtils.deleteFile(filePath);
          logger.info(`Deleted expired cache file: ${file}`);
        }
      }
    } catch (error) {
      logger.warn('Error cleaning expired game cache:', error);
    }
  }

  /**
   * 启动游戏
   */
  async launchGame(gameType) {
    try {
      // 首先从缓存加载游戏信息
      const cachedGames = await this.loadGamesFromCache();
      
      // 查找对应游戏
      let gameInfo = cachedGames.find(game => {
        if (gameType === 'genshin' && game.name === '原神') return true;
        if (gameType === 'starrail' && game.name === '崩坏：星穹铁道') return true;
        if (gameType === 'zenless' && game.name === '绝区零') return true;
        if (gameType === 'wuthering' && game.name === '鸣潮') return true;
        if (gameType === 'endfield' && game.name === '明日方舟：终末地') return true;
        return false;
      });
      
      // 检查缓存中的游戏路径是否有效
      if (gameInfo) {
        const exePath = gameInfo.launcherExe || gameInfo.gameExe;
        if (exePath && fs.existsSync(exePath)) {
          const fullExePath = path.resolve(exePath);
          logger.info(`Launching game from cache: ${gameInfo.name}`);
          // 启动游戏 - 添加工作目录设置
          const cwd = path.dirname(fullExePath);
          logger.info(`Launching game from cache: ${gameInfo.name} at ${fullExePath}, working directory: ${cwd}`);
          logger.info(`实际触发的 exe 完整路径: ${fullExePath}`);
          // 尝试使用 cmd /c 来启动游戏
          spawn('cmd', ['/c', fullExePath], { detached: true, stdio: 'ignore', cwd: cwd });
          return { success: true, message: '游戏启动成功' };
        } else {
          logger.warn('Cached game path invalid, scanning again');
          gameInfo = null;
        }
      }
      
      // 如果缓存中没有找到或路径无效，扫描游戏
      if (!gameInfo) {
        logger.info('No valid cached game found, scanning all games');
        const games = await this.scanAllGames();
        
        // 查找对应游戏
        gameInfo = games.find(game => {
          if (gameType === 'genshin' && game.name === '原神') return true;
          if (gameType === 'starrail' && game.name === '崩坏：星穹铁道') return true;
          if (gameType === 'zenless' && game.name === '绝区零') return true;
          if (gameType === 'wuthering' && game.name === '鸣潮') return true;
          if (gameType === 'endfield' && game.name === '明日方舟：终末地') return true;
          return false;
        });
        
        if (!gameInfo) {
          return { success: false, message: '游戏未找到' };
        }
      }
      
      // 选择启动器或游戏可执行文件
      const exePath = gameInfo.launcherExe || gameInfo.gameExe;
      if (!exePath || !fs.existsSync(exePath)) {
        return { success: false, message: '游戏可执行文件不存在' };
      }
      
      const fullExePath = path.resolve(exePath);
      // 启动游戏 - 添加工作目录设置
      const cwd = path.dirname(fullExePath);
      logger.info(`Launching game: ${gameInfo.name} at ${fullExePath}, working directory: ${cwd}`);
      logger.info(`实际触发的 exe 完整路径: ${fullExePath}`);
      // 尝试使用 cmd /c 来启动游戏
      spawn('cmd', ['/c', fullExePath], { detached: true, stdio: 'ignore', cwd: cwd });
      
      return { success: true, message: '游戏启动成功' };
    } catch (error) {
      logger.error('Error launching game:', error);
      return { success: false, message: `启动游戏失败: ${error.message}` };
    }
  }

  /**
   * 打开游戏目录选择对话框
   */
  async openGameDirectoryDialog(gameType) {
    try {
      
      // 打开目录选择对话框
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: '选择游戏目录',
        defaultPath: process.env.USERPROFILE || ''
      });
      
      if (result.canceled || !result.filePaths.length) {
        return { success: false, message: '用户取消选择' };
      }
      
      const selectedPath = result.filePaths[0];
      
      // 验证目录是否包含游戏可执行文件
      let gameExe = null;
      let launcherExe = null;
      
      // 根据游戏类型查找可执行文件
      const gameRules = GAME_RULES.find(rule => {
        if (gameType === 'genshin' && rule.name === '原神') return true;
        if (gameType === 'starrail' && rule.name === '崩坏：星穹铁道') return true;
        if (gameType === 'zenless' && rule.name === '绝区零') return true;
        if (gameType === 'wuthering' && rule.name === '鸣潮') return true;
        if (gameType === 'endfield' && rule.name === '明日方舟：终末地') return true;
        return false;
      });
      
      if (gameRules) {
        // 查找游戏可执行文件
        for (const exeName of gameRules.exeNames) {
          for (const subDir of gameRules.possibleSubDirs) {
            const checkPath = path.join(selectedPath, subDir, exeName);
            if (fs.existsSync(checkPath)) {
              gameExe = checkPath;
              break;
            }
          }
          if (gameExe) break;
        }
        
        // 查找启动器
        const launcherPath = path.join(selectedPath, 'launcher.exe');
        if (fs.existsSync(launcherPath)) {
          launcherExe = launcherPath;
        }
      }
      
      if (!gameExe && !launcherExe) {
        return { success: false, message: '所选目录不包含游戏可执行文件' };
      }
      
      // 计算目录大小
      const sizeBytes = await FileSystemUtils.calculateDirectorySizeAsync(selectedPath);
      const size = FileSystemUtils.formatFileSize(sizeBytes);
      
      // 获取图标
      const exeForIcon = gameExe || launcherExe;
      const iconBase64 = exeForIcon ? await FileSystemUtils.getFileIconBase64(exeForIcon) : null;
      
      // 保存游戏信息到缓存
      const gameInfo = {
        name: gameRules ? gameRules.name : 'Unknown Game',
        installRoot: selectedPath,
        gameExe: gameExe,
        launcherExe: launcherExe,
        iconBase64: iconBase64,
        size: size
      };
      
      await this._saveGameToCache(gameInfo);
      
      return {
        success: true,
        path: selectedPath,
        size: size,
        iconBase64: iconBase64
      };
    } catch (error) {
      logger.error('Error opening game directory dialog:', error);
      return { success: false, message: `打开目录选择对话框失败: ${error.message}` };
    }
  }
}

// 导出单例实例
export default new GameScannerService();