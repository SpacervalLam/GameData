import localforage from 'localforage';
import type { GachaRecord, StorageConfig } from '../types';

// 存储键名
const STORAGE_KEYS = {
  PLAYER_DATA: 'player_data',
  GACHA_RECORDS: 'gacha_records',
  STORAGE_CONFIG: 'storage_config',
  SETTINGS: 'settings'
};

// 初始化本地存储
localforage.config({
  name: 'GameDataAnalyzer',
  storeName: 'gamedata'
});

/**
 * 保存玩家数据到本地存储
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @param data 玩家数据
 */
export async function savePlayerData(uid: string, game: string, data: any): Promise<void> {
  try {
    const key = `${game}:${uid}`;
    const existingData = await localforage.getItem<Record<string, any>>(STORAGE_KEYS.PLAYER_DATA) || {};
    existingData[key] = {
      data,
      lastUpdated: new Date().toISOString()
    };
    await localforage.setItem(STORAGE_KEYS.PLAYER_DATA, existingData);
  } catch (error) {
    console.error('Error saving player data:', error);
    throw new Error('Failed to save player data');
  }
}

/**
 * 获取玩家数据从本地存储
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 玩家数据
 */
export async function getPlayerData(uid: string, game: string): Promise<any | null> {
  try {
    const key = `${game}:${uid}`;
    const existingData = await localforage.getItem<Record<string, any>>(STORAGE_KEYS.PLAYER_DATA) || {};
    return existingData[key]?.data || null;
  } catch (error) {
    console.error('Error getting player data:', error);
    return null;
  }
}

/**
 * 保存抽卡记录到本地存储
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @param records 抽卡记录
 */
export async function saveGachaRecords(uid: string, game: string, records: GachaRecord[]): Promise<void> {
  try {
    const key = `${game}:${uid}`;
    const existingData = await localforage.getItem<Record<string, any>>(STORAGE_KEYS.GACHA_RECORDS) || {};
    existingData[key] = {
      records,
      lastUpdated: new Date().toISOString()
    };
    await localforage.setItem(STORAGE_KEYS.GACHA_RECORDS, existingData);
  } catch (error) {
    console.error('Error saving gacha records:', error);
    throw new Error('Failed to save gacha records');
  }
}

/**
 * 获取抽卡记录从本地存储
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 抽卡记录列表
 */
export async function getGachaRecords(uid: string, game: string): Promise<GachaRecord[]> {
  try {
    const key = `${game}:${uid}`;
    const existingData = await localforage.getItem<Record<string, any>>(STORAGE_KEYS.GACHA_RECORDS) || {};
    return existingData[key]?.records || [];
  } catch (error) {
    console.error('Error getting gacha records:', error);
    return [];
  }
}

/**
 * 保存存储配置
 * @param config 存储配置
 */
export async function saveStorageConfig(config: StorageConfig): Promise<void> {
  try {
    await localforage.setItem(STORAGE_KEYS.STORAGE_CONFIG, config);
  } catch (error) {
    console.error('Error saving storage config:', error);
    throw new Error('Failed to save storage config');
  }
}

/**
 * 获取存储配置
 * @returns 存储配置
 */
export async function getStorageConfig(): Promise<StorageConfig> {
  try {
    const config = await localforage.getItem<StorageConfig>(STORAGE_KEYS.STORAGE_CONFIG);
    return config || { type: 'local' };
  } catch (error) {
    console.error('Error getting storage config:', error);
    return { type: 'local' };
  }
}

/**
 * 清除所有本地存储数据
 */
export async function clearAllData(): Promise<void> {
  try {
    await localforage.clear();
  } catch (error) {
    console.error('Error clearing data:', error);
    throw new Error('Failed to clear data');
  }
}

/**
 * 导出所有数据为 JSON
 * @returns 导出的数据
 */
export async function exportAllData(): Promise<string> {
  try {
    const playerData = await localforage.getItem(STORAGE_KEYS.PLAYER_DATA) || {};
    const gachaRecords = await localforage.getItem(STORAGE_KEYS.GACHA_RECORDS) || {};
    const settings = await localforage.getItem(STORAGE_KEYS.SETTINGS) || {};
    
    const exportData = {
      playerData,
      gachaRecords,
      settings,
      exportTime: new Date().toISOString()
    };
    
    return JSON.stringify(exportData, null, 2);
  } catch (error) {
    console.error('Error exporting data:', error);
    throw new Error('Failed to export data');
  }
}

/**
 * 导入数据从 JSON
 * @param data 导入的 JSON 字符串
 */
export async function importAllData(data: string): Promise<void> {
  try {
    const parsed = JSON.parse(data);
    
    if (parsed.playerData) {
      await localforage.setItem(STORAGE_KEYS.PLAYER_DATA, parsed.playerData);
    }
    
    if (parsed.gachaRecords) {
      await localforage.setItem(STORAGE_KEYS.GACHA_RECORDS, parsed.gachaRecords);
    }
    
    if (parsed.settings) {
      await localforage.setItem(STORAGE_KEYS.SETTINGS, parsed.settings);
    }
  } catch (error) {
    console.error('Error importing data:', error);
    throw new Error('Failed to import data');
  }
}