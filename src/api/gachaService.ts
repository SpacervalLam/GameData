import type { GachaRecord, GachaProbability } from '../types';
import { importGachaRecords, exportGachaRecords, getGachaUrl, getGachaRecordsByUrl, getGameTypeFromUrl } from './api';

/**
 * 抽卡记录分析服务
 */
export class GachaService {
  /**
   * 分析抽卡记录
   * @param records 抽卡记录列表
   * @returns 分析结果
   */
  static analyzeRecords(records: GachaRecord[]) {
    const total = records.length;
    const fiveStar = records.filter(r => r.rarity === 5).length;
    const fourStar = records.filter(r => r.rarity === 4).length;
    const threeStar = records.filter(r => r.rarity === 3).length;
    
    const fiveStarRate = (fiveStar / total) * 100;
    const fourStarRate = (fourStar / total) * 100;
    const threeStarRate = (threeStar / total) * 100;
    
    // 计算每个卡池的抽卡情况
    const poolStats = this.calculatePoolStats(records);
    
    // 计算保底情况
    const pityStats = this.calculatePityStats(records);
    
    // 计算时间分布
    const timeStats = this.calculateTimeStats(records);
    
    return {
      total,
      rarity: {
        fiveStar,
        fourStar,
        threeStar,
        fiveStarRate: fiveStarRate.toFixed(2),
        fourStarRate: fourStarRate.toFixed(2),
        threeStarRate: threeStarRate.toFixed(2)
      },
      poolStats,
      pityStats,
      timeStats
    };
  }
  
  /**
   * 计算每个卡池的抽卡情况
   * @param records 抽卡记录列表
   * @returns 卡池统计结果
   */
  private static calculatePoolStats(records: GachaRecord[]) {
    const pools: Record<string, any> = {};
    
    records.forEach(record => {
      const poolId = record.gacha_type || 'unknown';
      if (!pools[poolId]) {
        pools[poolId] = {
          total: 0,
          fiveStar: 0,
          fourStar: 0,
          threeStar: 0,
          limited: 0,
          new: 0
        };
      }
      
      pools[poolId].total++;
      if (record.rarity === 5) pools[poolId].fiveStar++;
      if (record.rarity === 4) pools[poolId].fourStar++;
      if (record.rarity === 3) pools[poolId].threeStar++;
      if (record.isLimited) pools[poolId].limited++;
      if (record.isNew) pools[poolId].new++;
    });
    
    return pools;
  }
  
  /**
   * 计算保底情况
   * @param records 抽卡记录列表
   * @returns 保底统计结果
   */
  private static calculatePityStats(records: GachaRecord[]) {
    const pityCounts: Record<number, number> = {};
    let currentPity = 1;
    
    records.forEach(record => {
      if (record.rarity === 5) {
        if (!pityCounts[currentPity]) {
          pityCounts[currentPity] = 0;
        }
        pityCounts[currentPity]++;
        currentPity = 1;
      } else {
        currentPity++;
      }
    });
    
    return pityCounts;
  }
  
  /**
   * 计算时间分布
   * @param records 抽卡记录列表
   * @returns 时间统计结果
   */
  private static calculateTimeStats(records: GachaRecord[]) {
    const dailyStats: Record<string, number> = {};
    const monthlyStats: Record<string, number> = {};
    
    records.forEach(record => {
      const date = new Date(record.time);
      const dayKey = date.toISOString().split('T')[0];
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      dailyStats[dayKey] = (dailyStats[dayKey] || 0) + 1;
      monthlyStats[monthKey] = (monthlyStats[monthKey] || 0) + 1;
    });
    
    return {
      daily: dailyStats,
      monthly: monthlyStats
    };
  }
  
  /**
   * 计算抽卡概率
   * @param _pity 当前保底计数
   * @param game 游戏类型
   * @returns 当前抽卡概率
   */
  static calculateProbability(_pity: number, game: string = 'genshin'): GachaProbability {
    switch (game) {
      case 'genshin':
        return {
          baseRate: 0.006,
          pityStart: 74,
          hardPity: 90,
          rateIncrease: 0.06,
          softPityRate: Array.from({ length: 90 }, (_, i) => {
            if (i < 73) return 0.006;
            return 0.006 + (i - 73) * 0.06;
          })
        };
      case 'starrail':
        return {
          baseRate: 0.006,
          pityStart: 74,
          hardPity: 90,
          rateIncrease: 0.06,
          softPityRate: Array.from({ length: 90 }, (_, i) => {
            if (i < 73) return 0.006;
            return 0.006 + (i - 73) * 0.06;
          })
        };
      case 'zenless':
        return {
          baseRate: 0.007,
          pityStart: 70,
          hardPity: 80,
          rateIncrease: 0.07,
          softPityRate: Array.from({ length: 80 }, (_, i) => {
            if (i < 69) return 0.007;
            return 0.007 + (i - 69) * 0.07;
          })
        };
      default:
        return {
          baseRate: 0.006,
          pityStart: 74,
          hardPity: 90,
          rateIncrease: 0.06,
          softPityRate: Array.from({ length: 90 }, (_, i) => {
            if (i < 73) return 0.006;
            return 0.006 + (i - 73) * 0.06;
          })
        };
    }
  }
  
  /**
   * 导出抽卡记录
   * @param records 抽卡记录列表
   * @param game 游戏类型
   * @param uid 玩家 UID
   * @returns 格式化的 JSON 字符串
   */
  static exportRecords(records: GachaRecord[], game: string, uid: string): string {
    return exportGachaRecords(records, game, uid);
  }
  
  /**
   * 导入抽卡记录
   * @param data 格式化的 JSON 字符串
   * @returns 抽卡记录列表
   */
  static importRecords(data: string): GachaRecord[] {
    return importGachaRecords(data);
  }
  
  /**
   * 合并抽卡记录
   * @param records1 第一条记录列表
   * @param records2 第二条记录列表
   * @returns 合并后的记录列表
   */
  static mergeRecords(records1: GachaRecord[], records2: GachaRecord[]): GachaRecord[] {
    const idSet = new Set(records1.map(r => r.id));
    const newRecords = records2.filter(r => !idSet.has(r.id));
    return [...records1, ...newRecords].sort((a, b) => 
      new Date(a.time).getTime() - new Date(b.time).getTime()
    );
  }
  
  /**
   * 过滤抽卡记录
   * @param records 抽卡记录列表
   * @param filters 过滤条件
   * @returns 过滤后的记录列表
   */
  static filterRecords(records: GachaRecord[], filters: {
    rarity?: number[];
    type?: string[];
    startDate?: string;
    endDate?: string;
    isLimited?: boolean;
  }): GachaRecord[] {
    return records.filter(record => {
      if (filters.rarity && !filters.rarity.includes(record.rarity)) {
        return false;
      }
      if (filters.type && !filters.type.includes(record.type)) {
        return false;
      }
      if (filters.startDate) {
        const recordDate = new Date(record.time);
        const startDate = new Date(filters.startDate);
        if (recordDate < startDate) {
          return false;
        }
      }
      if (filters.endDate) {
        const recordDate = new Date(record.time);
        const endDate = new Date(filters.endDate);
        if (recordDate > endDate) {
          return false;
        }
      }
      if (filters.isLimited !== undefined && record.isLimited !== filters.isLimited) {
        return false;
      }
      return true;
    });
  }
  
  /**
   * 获取抽卡记录的摘要信息
   * @param records 抽卡记录列表
   * @returns 摘要信息
   */
  static getRecordsSummary(records: GachaRecord[]) {
    const analysis = this.analyzeRecords(records);
    
    return {
      total: analysis.total,
      fiveStarCount: analysis.rarity.fiveStar,
      fiveStarRate: analysis.rarity.fiveStarRate,
      averagePity: this.calculateAveragePity(records),
      latestRecord: records.length > 0 ? records[records.length - 1] : null,
      oldestRecord: records.length > 0 ? records[0] : null
    };
  }
  
  /**
   * 计算平均保底次数
   * @param records 抽卡记录列表
   * @returns 平均保底次数
   */
  private static calculateAveragePity(records: GachaRecord[]) {
    const pityCounts: number[] = [];
    let currentPity = 1;
    
    records.forEach(record => {
      if (record.rarity === 5) {
        pityCounts.push(currentPity);
        currentPity = 1;
      } else {
        currentPity++;
      }
    });
    
    if (pityCounts.length === 0) return 0;
    return (pityCounts.reduce((sum, count) => sum + count, 0) / pityCounts.length).toFixed(2);
  }
  
  /**
   * 自动获取抽卡记录 URL
   * @param gameType 游戏类型
   * @returns 抽卡记录 URL
   */
  static async getAutoGachaUrl(gameType: 'genshin' | 'starrail' | 'zenless' = 'starrail'): Promise<string> {
    return getGachaUrl(undefined, gameType);
  }
  
  /**
   * 从 URL 获取抽卡记录
   * @param url 抽卡记录 URL
   * @param gameType 游戏类型
   * @param uid 玩家 UID（可选，用于验证）
   * @returns 抽卡记录列表
   */
  static async getRecordsFromUrl(url: string, gameType?: 'genshin' | 'starrail' | 'zenless', uid?: string): Promise<GachaRecord[]> {
    const detectedGameType = gameType || getGameTypeFromUrl(url);
    if (!detectedGameType) {
      throw new Error('无法从 URL 中检测游戏类型，请手动指定');
    }
    const records = await getGachaRecordsByUrl(url, detectedGameType);
    
    // 验证 UID（如果提供）
    if (uid && records.length > 0) {
      // 获取所有记录的UID（应该都相同）
      const recordUids = new Set(records.map(record => record.uid));
      if (recordUids.size > 1) {
        throw new Error('获取到的抽卡记录包含多个不同的 UID');
      }
      const recordUid = Array.from(recordUids)[0];
      if (recordUid && recordUid.toString() !== uid) {
        throw new Error('获取到的抽卡记录与输入的 UID 不匹配，请手动输入抽卡记录 URL');
      }
    }
    
    return records;
  }
  
  /**
   * 自动从本地系统获取抽卡记录
   * @param gameType 游戏类型
   * @param uid 玩家 UID（可选，用于验证）
   * @returns 抽卡记录列表
   */
  static async getRecordsFromLocal(gameType: 'genshin' | 'starrail' | 'zenless' = 'starrail', uid?: string): Promise<GachaRecord[]> {
    try {
      const url = await getGachaUrl(undefined, gameType);
      const records = await getGachaRecordsByUrl(url, gameType);
      
      // 验证 UID（如果提供）
      if (uid && records.length > 0) {
        // 获取所有记录的UID（应该都相同）
        const recordUids = new Set(records.map(record => record.uid));
        if (recordUids.size > 1) {
          throw new Error('获取到的抽卡记录包含多个不同的 UID');
        }
        const recordUid = Array.from(recordUids)[0];
        if (recordUid && recordUid.toString() !== uid) {
          throw new Error('获取到的抽卡记录与输入的 UID 不匹配，请手动输入抽卡记录 URL');
        }
      }
      
      return records;
    } catch (error: any) {
      if (error.message === '无法提取抽卡记录 URL') {
        // 如果无法提取URL，返回空数组
        return [];
      }
      // 其他错误继续抛出
      throw error;
    }
  }
}
