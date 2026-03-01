import localforage from 'localforage';

// 配置 localforage
localforage.config({
  name: 'GameDataTool',
  storeName: 'game_data_cache',
  description: '缓存游戏数据'
});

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
    const cacheKey = generateCacheKey(uid, game);
    const cacheData = {
      data,
      timestamp: Date.now(),
      ttl: data.ttl || 3600 // 默认缓存 1 小时
    };
    await localforage.setItem(cacheKey, cacheData);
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
    const cacheKey = generateCacheKey(uid, game);
    const cacheData = await localforage.getItem(cacheKey);
    
    if (!cacheData || typeof cacheData !== 'object' || !('data' in cacheData) || !('timestamp' in cacheData) || !('ttl' in cacheData)) {
      return null;
    }
    
    const { data, timestamp, ttl } = cacheData as { data: any; timestamp: number; ttl: number };
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      await localforage.removeItem(cacheKey);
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
    const cacheKey = generateGachaCacheKey(uid, game);
    const cacheData = {
      records,
      timestamp: Date.now(),
      ttl: 86400 // 抽卡记录缓存 24 小时
    };
    await localforage.setItem(cacheKey, cacheData);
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
    const cacheKey = generateGachaCacheKey(uid, game);
    const cacheData = await localforage.getItem(cacheKey);
    
    if (!cacheData || typeof cacheData !== 'object' || !('records' in cacheData) || !('timestamp' in cacheData) || !('ttl' in cacheData)) {
      return [];
    }
    
    const { records, timestamp, ttl } = cacheData as { records: any[]; timestamp: number; ttl: number };
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      await localforage.removeItem(cacheKey);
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
    
    // 遍历所有缓存项
    await localforage.iterate((value: any, key: string) => {
      if (value.timestamp && value.ttl) {
        if (now - value.timestamp > value.ttl * 1000) {
          localforage.removeItem(key);
          cleared++;
        }
      }
    });
    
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
    
    // 遍历所有缓存项
    await localforage.iterate((_value: any, key: string) => {
      if (key.startsWith(`${CACHE_PREFIX}${game}_`) || key.startsWith(`${GACHA_PREFIX}${game}_`)) {
        localforage.removeItem(key);
        cleared++;
      }
    });
    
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
    const keys = await localforage.keys();
    const cacheKeys = keys.filter(key => 
      key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX)
    );
    
    for (const key of cacheKeys) {
      await localforage.removeItem(key);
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
    const keys = await localforage.keys();
    const cacheKeys = keys.filter(key => 
      key.startsWith(CACHE_PREFIX) || key.startsWith(GACHA_PREFIX)
    );
    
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
