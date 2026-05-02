import { app, BrowserWindow, screen } from 'electron';
import path from 'path';
import url from 'url';
import { fileURLToPath } from 'url';

// ES模块中获取__dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 初始化日志系统
import logger from './utils/Logger.js';
logger.init({ level: 'info', enableFile: true });

// 初始化数据库
import databaseService from './services/DatabaseService.js';

// 加载IPC控制器
import './ipc/index.js';

// 清理服务
import gameScannerService from './services/GameScannerService.js';
import scraperService from './services/ScraperService.js';

let mainWindow;

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  
  // 计算窗口大小，在屏幕四周预留更多空间
  const windowWidth = width - 300;
  const windowHeight = height - 200;
  
  // 计算窗口位置，使其居中
  const x = 150;
  const y = 100;
  
  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: x,
    y: y,
    frame: false, // 无边框
    resizable: false, // 不允许调整大小
    webPreferences: {
      preload: path.join(__dirname, '../electron/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false // 允许加载本地文件
    }
  });

  // 加载应用
  mainWindow.loadURL('http://localhost:5173');

  // 打开开发者工具
  mainWindow.webContents.openDevTools();

  // 窗口关闭时的处理
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// 应用准备就绪时创建窗口
app.whenReady().then(async () => {
  logger.info('Electron app starting...');
  
  try {
    // 初始化数据库
    logger.info('Initializing database...');
    const dbInitResult = await databaseService.init();
    logger.info(`Database initialization result: ${dbInitResult}`);
    
    // 清理过期缓存
    logger.info('Cleaning expired cache...');
    await gameScannerService.cleanExpiredGameCache();
    logger.info('Game cache cleaned');
    
    scraperService.cleanExpiredBannerCache();
    logger.info('Banner cache cleaned');
    
    // 主动更新所有游戏的 Banner 缓存（在后台执行，不阻塞应用启动）
    logger.info('Updating banner caches in background...');
    const updateBannerCaches = async () => {
      try {
        const gameTypes = ['genshin', 'starrail', 'zenless', 'wuthering', 'endfield'];
        
        // 并行处理所有游戏的 Banner 抓取
        const promises = gameTypes.map(async (gameType) => {
          try {
            await scraperService.fetchGameBanner(gameType);
            logger.debug(`Banner cache updated for ${gameType}`);
          } catch (error) {
            logger.error(`Error updating banner cache for ${gameType}:`, error);
          }
        });
        
        // 等待所有并行任务完成
        await Promise.all(promises);
        logger.debug('Banner caches updated');
        
        // 再次清理过期的 Banner 缓存，确保只保留最新的缓存
        scraperService.cleanExpiredBannerCache(1);
        logger.debug('Expired banner caches cleaned');
      } catch (error) {
        logger.error('Error in banner cache update process:', error);
      }
    };
    
    // 在后台执行 Banner 缓存更新，不阻塞应用启动
    updateBannerCaches().catch(error => {
      logger.error('Error starting banner cache update:', error);
    });
    
    // 创建窗口
    logger.info('Creating window...');
    createWindow();
    logger.info('Window created');
    
    // 启动游戏扫描 - 先从缓存加载，缓存无效时再进行全盘扫描
    logger.info('Loading games from cache...');
    gameScannerService.loadGamesFromCache().then(cachedGames => {
      if (cachedGames && cachedGames.length > 0) {
        logger.info(`Found ${cachedGames.length} games from cache`);
      } else {
        logger.info('No games found in cache, scanning all games...');
        return gameScannerService.scanAllGames().then(games => {
          logger.info(`Found ${games.length} games during startup`);
          return games;
        });
      }
    }).catch(error => {
      logger.error('Error loading games during startup:', error);
      // 出错时尝试全盘扫描
      logger.info('Attempting full scan after error...');
      gameScannerService.scanAllGames().then(games => {
        logger.info(`Found ${games.length} games during startup`);
      }).catch(scanError => {
        logger.error('Error scanning games during startup:', scanError);
      });
    });
    
    // 处理macOS的特殊情况
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  } catch (error) {
    console.error('Error in app.whenReady:', error);
    // 即使出错也创建窗口
    createWindow();
  }
});

// 关闭所有窗口时退出应用（Windows和Linux）
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // 关闭数据库连接
    databaseService.close();
    app.quit();
  }
});

// 应用退出前的清理
app.on('before-quit', () => {
  // 关闭数据库连接
  databaseService.close();
  logger.info('Electron app quitting...');
});