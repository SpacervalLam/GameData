import { BrowserWindow, app } from 'electron';
import path from 'path';
import https from 'https';
import fs from 'fs';
import { SCRAPER_CONFIGS } from '../config/scraperConfigs.js';
import FileSystemUtils from '../utils/FileSystem.js';
import logger from '../utils/Logger.js';

/**
 * 核心基类：负责所有的 Electron 窗口生命周期
 */
class BaseBannerScraper {
  constructor(config) {
    this.config = config;
  }

  async scrape() {
    return new Promise((resolve) => {
      logger.info(`[Scraper] Starting fetch for ${this.config.gameName}...`);
      
      const hiddenWindow = new BrowserWindow({
        show: false,
        webPreferences: { images: true, javascript: true, webSecurity: false }
      });

      let hasResolved = false;
      const fallbackUrl = this.config.fallbackUrl;

      // 统一的安全返回与清理闭包
      const safeResolve = (result) => {
        if (!hasResolved) {
          hasResolved = true;
          try {
            clearTimeout(timeoutId);
          } catch (error) {
            // 忽略 timeoutId 未定义的错误
          }
          try {
            if (!hiddenWindow.isDestroyed()) {
              hiddenWindow.close();
            }
          } catch (error) {
            // 忽略窗口关闭错误
          }
          resolve(result || fallbackUrl);
        }
      };

      // 统一超时控制
      let timeoutId;
      try {
        timeoutId = setTimeout(() => {
          logger.warn(`[Scraper] ${this.config.gameName} timed out.`);
          safeResolve(null);  
        }, this.config.timeoutMs);
      } catch (error) {
        logger.error(`[Scraper] Error setting timeout:`, error);
        safeResolve(null);
        return;
      }

      try {
        hiddenWindow.loadURL(this.config.targetUrl);

        // 统一加载与提取流程
        hiddenWindow.webContents.on('did-finish-load', async () => {
          try {
            await new Promise(r => setTimeout(r, this.config.renderDelayMs));
            
            const result = await hiddenWindow.webContents.executeJavaScript(this.config.extractScript);
            logger.info(`[Scraper] ${this.config.gameName} result:`, result ? 'Success' : 'Failed');
            safeResolve(result);
            
          } catch (error) {
            logger.error(`[Scraper] Execution error for ${this.config.gameName}:`, error);
            safeResolve(null);
          }
        });

        hiddenWindow.webContents.on('did-fail-load', () => safeResolve(null));
      } catch (error) {
        logger.error(`[Scraper] Error loading URL:`, error);
        safeResolve(null);
      }
    });
  }
}

/**
 * 爬虫工厂：对外暴露单一的创建接口
 */
class ScraperFactory {
  static createScraper(gameType) {
    const config = SCRAPER_CONFIGS[gameType];
    if (!config) {
      throw new Error(`[ScraperFactory] Unsupported game type: ${gameType}`);
    }
    return new BaseBannerScraper(config);
  }
}

class ScraperService {
  constructor() {
    // 抓取策略映射
    this.scrapeStrategies = {
      starrail: this._scrapeWithFactory.bind(this),
      zenless: this._scrapeWithFactory.bind(this),
      wuthering: this._scrapeWithFactory.bind(this),
      endfield: this._scrapeWithFactory.bind(this),
      genshin: this._scrapeWithFactory.bind(this)
    };
  }

  /**
   * 抓取游戏Banner图片
   * @param {string} gameType - 游戏类型
   * @returns {Promise<string>} Banner图片URL
   */
  async fetchGameBanner(gameType) {
    try {
      // 先尝试从缓存获取
      const cachedBanner = this._getCachedBannerImage(gameType);
      if (cachedBanner) {
        logger.info(`Using cached banner for ${gameType}`);
        return cachedBanner;
      }

      // 使用对应游戏的抓取策略
      if (this.scrapeStrategies[gameType]) {
        const bannerUrl = await this.scrapeStrategies[gameType](gameType);
        if (bannerUrl) {
          // 缓存Banner图片
          await this._cacheBannerImage(bannerUrl, gameType);
          return bannerUrl;
        }
      }

      // 使用兜底URL
      return SCRAPER_CONFIGS[gameType]?.fallbackUrl || null;
    } catch (error) {
      logger.error(`Error fetching banner for ${gameType}:`, error);
      return SCRAPER_CONFIGS[gameType]?.fallbackUrl || null;
    }
  }

  /**
   * 使用工厂模式抓取Banner
   */
  async _scrapeWithFactory(gameType) {
    try {
      const scraper = ScraperFactory.createScraper(gameType);
      return await scraper.scrape();
    } catch (error) {
      logger.error(`Error scraping with factory for ${gameType}:`, error);
      return SCRAPER_CONFIGS[gameType]?.fallbackUrl || null;
    }
  }

  /**
   * 通用函数：从指定URL获取页面上最大的图片
   * @param {string} pageUrl - 页面URL
   * @returns {Promise<string|null>} 最大图片的URL
   */
  async fetchLargestImageFromUrl(pageUrl) {
    return new Promise((resolve, reject) => {
      const hiddenWindow = new BrowserWindow({
        show: false,
        webPreferences: {
          images: true,
          javascript: true,
          webSecurity: false
        }
      });

      let hasResolved = false;

      // 超时保护：10秒后强制返回，防止卡死
      const timeout = setTimeout(() => {
        if (!hasResolved) {
          hasResolved = true;
          hiddenWindow.close();
          reject(new Error('Fetch timeout'));
        }
      }, 10000);

      hiddenWindow.loadURL(pageUrl);

      hiddenWindow.webContents.on('did-finish-load', async () => {
        try {
          // 等待资源加载
          await new Promise(r => setTimeout(r, 3000));

          // 极简核心逻辑：找页面上最大的 <img> 标签
          const result = await hiddenWindow.webContents.executeJavaScript(`
            (() => {
              try {
                const imgs = Array.from(document.querySelectorAll('img'));
                
                // 过滤掉无效图片
                const validImgs = imgs.filter(img => 
                  img.src && 
                  img.src.startsWith('http') && 
                  !img.src.includes('icon') && // 排除小图标
                  !img.src.includes('logo')
                );

                if (validImgs.length === 0) return null;

                // 按面积排序，取最大的
                validImgs.sort((a, b) => {
                  const areaA = (a.naturalWidth || a.width || 0) * (a.naturalHeight || a.height || 0);
                  const areaB = (b.naturalWidth || b.width || 0) * (b.naturalHeight || b.height || 0);
                  return areaB - areaA;
                });

                return validImgs[0].src;
              } catch (e) {
                console.error('Internal JS error:', e);
                return null;
              }
            })()
          `);

          if (!hasResolved) {
            hasResolved = true;
            clearTimeout(timeout);
            hiddenWindow.close();
            resolve(result);
          }
        } catch (err) {
          if (!hasResolved) {
            hasResolved = true;
            clearTimeout(timeout);
            hiddenWindow.close();
            reject(err);
          }
        }
      });

      hiddenWindow.webContents.on('did-fail-load', (err) => {
        if (!hasResolved) {
          hasResolved = true;
          clearTimeout(timeout);
          hiddenWindow.close();
          reject(err);
        }
      });
    });
  }

  /**
   * 缓存banner图片到本地
   * @param {string} url - 图片URL
   * @param {string} gameType - 游戏类型
   * @returns {Promise<string>} 本地缓存路径
   */
  async _cacheBannerImage(url, gameType) {
    try {
      // 清理之前的缓存图片
      const cacheDir = this._getBannerCacheDir();
      const oldFiles = fs.readdirSync(cacheDir).filter(file => file.startsWith(`${gameType}_banner_`));
      oldFiles.forEach(file => {
        const oldPath = path.join(cacheDir, file);
        fs.unlinkSync(oldPath);
        logger.info('Deleted old cached image:', oldPath);
      });

      // 下载并缓存新图片
      const fileName = `${gameType}_banner_${Date.now()}.jpg`;
      const filePath = path.join(cacheDir, fileName);
      
      return new Promise((resolve, reject) => {
        https.get(url, (response) => {
          if (response.statusCode === 200) {
            const fileStream = fs.createWriteStream(filePath);
            response.pipe(fileStream);
            fileStream.on('finish', () => {
              fileStream.close();
              // 转换为file://协议的URL
              const fileUrl = `file://${filePath.replace(/\\/g, '/')}`;
              resolve(fileUrl);
            });
          } else {
            reject(new Error(`Failed to download image: ${response.statusCode}`));
          }
        }).on('error', (error) => {
          reject(error);
        });
      });
    } catch (error) {
      logger.error('Error caching banner image:', error);
      throw error;
    }
  }

  /**
   * 获取本地缓存的banner图片
   * @param {string} gameType - 游戏类型
   * @returns {string|null} 本地缓存路径（使用file://协议）
   */
  _getCachedBannerImage(gameType) {
    try {
      const cacheDir = this._getBannerCacheDir();
      const files = fs.readdirSync(cacheDir).filter(file => file.startsWith(`${gameType}_banner_`));
      if (files.length > 0) {
        // 按时间戳排序，获取最新的图片
        files.sort((a, b) => {
          const timestampA = parseInt(a.split('_')[2].split('.')[0]);
          const timestampB = parseInt(b.split('_')[2].split('.')[0]);
          return timestampB - timestampA;
        });
        const filePath = path.join(cacheDir, files[0]);
        // 转换为file://协议的URL
        return `file://${filePath.replace(/\\/g, '/')}`;
      }
      return null;
    } catch (error) {
      logger.error('Error getting cached banner image:', error);
      return null;
    }
  }

  /**
   * 清理过期的banner缓存
   * @param {number} days - 保留天数
   */
  cleanExpiredBannerCache(days = 7) {
    try {
      const cacheDir = this._getBannerCacheDir();
      const files = fs.readdirSync(cacheDir);
      const now = Date.now();
      const maxAge = days * 24 * 60 * 60 * 1000; // 7天
      
      files.forEach(file => {
        const filePath = path.join(cacheDir, file);
        const stat = fs.statSync(filePath);
        if (now - stat.mtime.getTime() > maxAge) {
          fs.unlinkSync(filePath);
          logger.info(`Deleted expired banner cache: ${file}`);
        }
      });
    } catch (error) {
      logger.error('Error cleaning expired banner cache:', error);
    }
  }

  /**
   * 获取banner缓存目录
   * @returns {string} 缓存目录路径
   */
  _getBannerCacheDir() {
    const appDataPath = app.getPath('userData');
    const bannerCachePath = path.join(appDataPath, 'banner_cache');
    if (!fs.existsSync(bannerCachePath)) {
      fs.mkdirSync(bannerCachePath, { recursive: true });
    }
    return bannerCachePath;
  }
}

// 导出单例实例
export default new ScraperService();