import localforage from 'localforage';

// 配置 localforage
localforage.config({
  name: 'GameDataTool',
  storeName: 'game_data_cache',
  description: '缓存游戏数据'
});

// 检查是否支持 IndexedDB
let useLocalStorage = false;

// 检查是否在 Electron 环境中
const isElectron = typeof window !== 'undefined' && (
  navigator.userAgent.includes('Electron') ||
  !!(window as any).electron ||
  (typeof (window as any).process === 'object' && (window as any).process.versions && (window as any).process.versions.electron)
);

try {
  // 尝试打开一个简单的 IndexedDB 连接来测试
  const request = indexedDB.open('test', 1);
  request.onerror = () => {
    console.warn('IndexedDB 不可用，将使用 localStorage 作为备用存储');
    useLocalStorage = true;
  };
} catch (error) {
  console.warn('IndexedDB 不可用，将使用 localStorage 作为备用存储:', error);
  useLocalStorage = true;
}

// 缓存键前缀
const CACHE_PREFIX = 'game_data_';
const GACHA_PREFIX = 'gacha_records_';

/**
 * 生成缓存键
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @param type 缓存类型
 * @returns 缓存键
 */
export function generateCacheKey(uid: string, game: string, type: string = 'full'): string {
  return `${CACHE_PREFIX}${game}_${uid}_${type}`;
}

/**
 * 生成抽卡记录缓存键
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 缓存键
 */
export function generateGachaCacheKey(uid: string, game: string): string {
  return `${GACHA_PREFIX}${game}_${uid}`;
}

/**
 * 保存玩家数据到缓存
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @param data 玩家数据
 * @returns 保存结果
 */
export async function savePlayerData(uid: string, game: string, data: any): Promise<boolean> {
  try {
    // 在 Electron 环境中，使用 IPC 调用主进程保存到本地文件
    if (isElectron) {
      console.log('Saving player data via Electron IPC');
      const ipcRenderer = (window as any).electron?.ipcRenderer;
      if (ipcRenderer && typeof ipcRenderer.invoke === 'function') {
        const result = await ipcRenderer.invoke('savePlayerData', uid, game, data, data.ttl || 3600);
        return result;
      }
    }
    
    // 在浏览器环境中，使用本地存储
    const cacheKey = generateCacheKey(uid, game);
    const cacheData = {
      data,
      timestamp: Date.now(),
      ttl: data.ttl || 3600 // 默认缓存 1 小时
    };
    
    if (useLocalStorage) {
      // 使用 localStorage
      localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    } else {
      // 使用 localforage (IndexedDB)
      await localforage.setItem(cacheKey, cacheData);
    }
    return true;
  } catch (error) {
    console.error('保存玩家数据失败:', error);
    return false;
  }
}

/**
 * 获取缓存的玩家数据
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 玩家数据或 null
 */
export async function getPlayerData(uid: string, game: string): Promise<any | null> {
  try {
    // 在 Electron 环境中，使用 IPC 调用主进程从本地文件读取
    if (isElectron) {
      console.log('Getting player data via Electron IPC');
      const ipcRenderer = (window as any).electron?.ipcRenderer;
      if (ipcRenderer && typeof ipcRenderer.invoke === 'function') {
        const data = await ipcRenderer.invoke('getPlayerData', uid, game);
        return data;
      }
    }
    
    // 在浏览器环境中，使用本地存储
    const cacheKey = generateCacheKey(uid, game);
    let cacheData;
    
    if (useLocalStorage) {
      // 使用 localStorage
      const storedData = localStorage.getItem(cacheKey);
      cacheData = storedData ? JSON.parse(storedData) : null;
    } else {
      // 使用 localforage (IndexedDB)
      cacheData = await localforage.getItem(cacheKey);
    }
    
    if (!cacheData || typeof cacheData !== 'object' || !('data' in cacheData) || !('timestamp' in cacheData) || !('ttl' in cacheData)) {
      return null;
    }
    
    const { data, timestamp, ttl } = cacheData as { data: any; timestamp: number; ttl: number };
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      if (useLocalStorage) {
        localStorage.removeItem(cacheKey);
      } else {
        await localforage.removeItem(cacheKey);
      }
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('获取玩家数据失败:', error);
    return null;
  }
}

/**
 * 保存抽卡记录到缓存
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @param records 抽卡记录
 * @returns 保存结果
 */
export async function saveGachaRecords(uid: string, game: string, records: any[]): Promise<boolean> {
  try {
    // 在 Electron 环境中，使用 IPC 调用主进程保存到本地文件
    if (isElectron) {
      console.log('Saving gacha records via Electron IPC');
      const ipcRenderer = (window as any).electron?.ipcRenderer;
      if (ipcRenderer && typeof ipcRenderer.invoke === 'function') {
        const result = await ipcRenderer.invoke('saveGachaRecords', uid, game, records);
        return result;
      }
    }
    
    // 在浏览器环境中，使用本地存储
    const cacheKey = generateGachaCacheKey(uid, game);
    const cacheData = {
      records,
      timestamp: Date.now(),
      ttl: 86400 // 抽卡记录缓存 24 小时
    };
    
    if (useLocalStorage) {
      // 使用 localStorage
      localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    } else {
      // 使用 localforage (IndexedDB)
      await localforage.setItem(cacheKey, cacheData);
    }
    return true;
  } catch (error) {
    console.error('保存抽卡记录失败:', error);
    return false;
  }
}

/**
 * 获取缓存的抽卡记录
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 抽卡记录或空数组
 */
export async function getGachaRecords(uid: string, game: string): Promise<any[]> {
  try {
    // 在 Electron 环境中，使用 IPC 调用主进程从本地文件读取
    if (isElectron) {
      console.log('Getting gacha records via Electron IPC');
      const ipcRenderer = (window as any).electron?.ipcRenderer;
      if (ipcRenderer && typeof ipcRenderer.invoke === 'function') {
        const records = await ipcRenderer.invoke('getGachaRecords', uid, game);
        return records;
      }
    }
    
    // 在浏览器环境中，使用本地存储
    const cacheKey = generateGachaCacheKey(uid, game);
    let cacheData;
    
    if (useLocalStorage) {
      // 使用 localStorage
      const storedData = localStorage.getItem(cacheKey);
      cacheData = storedData ? JSON.parse(storedData) : null;
    } else {
      // 使用 localforage (IndexedDB)
      cacheData = await localforage.getItem(cacheKey);
    }
    
    if (!cacheData || typeof cacheData !== 'object' || !('records' in cacheData) || !('timestamp' in cacheData) || !('ttl' in cacheData)) {
      return [];
    }
    
    const { records, timestamp, ttl } = cacheData as { records: any[]; timestamp: number; ttl: number };
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      if (useLocalStorage) {
        localStorage.removeItem(cacheKey);
      } else {
        await localforage.removeItem(cacheKey);
      }
      return [];
    }
    
    return records;
  } catch (error) {
    console.error('获取抽卡记录失败:', error);
    return [];
  }
}

/**
 * 清理过期缓存
 * @returns 清理的缓存数量
 */
export async function clearExpiredCache(): Promise<number> {
  try {
    let cleared = 0;
    const now = Date.now();
    
    if (useLocalStorage) {
      // 使用 localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX))) {
          try {
            const value = JSON.parse(localStorage.getItem(key) || '{}');
            if (value.timestamp && value.ttl) {
              if (now - value.timestamp > value.ttl * 1000) {
                localStorage.removeItem(key);
                cleared++;
              }
            }
          } catch (error) {
            // 解析失败，删除该键
            localStorage.removeItem(key);
            cleared++;
          }
        }
      }
    } else {
      // 使用 localforage (IndexedDB)
      await localforage.iterate((value: any, key: string) => {
        if (value.timestamp && value.ttl) {
          if (now - value.timestamp > value.ttl * 1000) {
            localforage.removeItem(key);
            cleared++;
          }
        }
      });
    }
    
    return cleared;
  } catch (error) {
    console.error('清理过期缓存失败:', error);
    return 0;
  }
}

/**
 * 清理指定游戏的缓存
 * @param game 游戏类型
 * @returns 清理的缓存数量
 */
export async function clearGameCache(game: string): Promise<number> {
  try {
    let cleared = 0;
    
    if (useLocalStorage) {
      // 使用 localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(`${CACHE_PREFIX}${game}_`) || key.startsWith(`${GACHA_PREFIX}${game}_`))) {
          localStorage.removeItem(key);
          cleared++;
        }
      }
    } else {
      // 使用 localforage (IndexedDB)
      await localforage.iterate((_value: any, key: string) => {
        if (key.startsWith(`${CACHE_PREFIX}${game}_`) || key.startsWith(`${GACHA_PREFIX}${game}_`)) {
          localforage.removeItem(key);
          cleared++;
        }
      });
    }
    
    return cleared;
  } catch (error) {
    console.error('清理游戏缓存失败:', error);
    return 0;
  }
}

/**
 * 清理所有缓存
 * @returns 清理的缓存数量
 */
export async function clearAllCache(): Promise<number> {
  try {
    let cacheKeys: string[] = [];
    
    if (useLocalStorage) {
      // 使用 localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX))) {
          cacheKeys.push(key);
        }
      }
      
      for (const key of cacheKeys) {
        localStorage.removeItem(key);
      }
    } else {
      // 使用 localforage (IndexedDB)
      const keys = await localforage.keys();
      cacheKeys = keys.filter(key => 
        key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX)
      );
      
      for (const key of cacheKeys) {
        await localforage.removeItem(key);
      }
    }
    
    return cacheKeys.length;
  } catch (error) {
    console.error('清理所有缓存失败:', error);
    return 0;
  }
}

/**
 * 获取缓存状态
 * @returns 缓存状态信息
 */
export async function getCacheStatus(): Promise<{
  total: number;
  gameCache: Record<string, number>;
  size: number;
}> {
  try {
    let cacheKeys: string[] = [];
    
    if (useLocalStorage) {
      // 使用 localStorage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX))) {
          cacheKeys.push(key);
        }
      }
    } else {
      // 使用 localforage (IndexedDB)
      const keys = await localforage.keys();
      cacheKeys = keys.filter(key => 
        key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX)
      );
    }
    
    const gameCache: Record<string, number> = {};
    for (const key of cacheKeys) {
      const match = key.match(/(genshin|starrail|zenless|wuthering)/);
      if (match) {
        const game = match[1];
        gameCache[game] = (gameCache[game] || 0) + 1;
      }
    }
    
    return {
      total: cacheKeys.length,
      gameCache,
      size: cacheKeys.length * 1024 // 估算大小
    };
  } catch (error) {
    console.error('获取缓存状态失败:', error);
    return {
      total: 0,
      gameCache: {},
      size: 0
    };
  }
}
