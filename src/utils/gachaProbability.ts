import type { GachaProbability, GachaRecord } from '../types';

// 游戏抽卡概率配置
const GACHA_CONFIGS = {
  genshin: {
    baseRate: 0.006, // 0.6%
    pityStart: 74,
    hardPity: 90,
    rateIncrease: 0.06, // 每抽增加 6%
    softPityRate: []
  },
  starrail: {
    baseRate: 0.006,
    pityStart: 74,
    hardPity: 90,
    rateIncrease: 0.06,
    softPityRate: []
  },
  zenless: {
    character: {
      baseRate: 0.006,
      pityStart: 74,
      hardPity: 90,
      rateIncrease: 0.06,
      softPityRate: []
    },
    weapon: {
      baseRate: 0.008,
      pityStart: 64,
      hardPity: 80,
      rateIncrease: 0.08,
      softPityRate: []
    }
  },
  wuthering: {
    baseRate: 0.008, // 0.8%
    pityStart: 65,
    hardPity: 80,
    rateIncrease: 0,
    softPityRate: [
      0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008,
      0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008,
      0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008,
      0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008,
      0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008, 0.008,
      0.008, 0.008, 0.008, 0.008, 0.008, // 1-65 抽
      0.048, 0.088, 0.128, 0.168, 0.208, // 66-70 抽
      0.288, 0.368, 0.448, 0.528, 0.608, // 71-75 抽
      0.708, 0.808, 0.908, // 76-78 抽
      0.999, 1.0 // 79-80 抽
    ]
  }
};

/**
 * 获取指定游戏的抽卡概率配置
 * @param game 游戏类型
 * @param type 卡池类型（可选）
 * @returns 抽卡概率配置
 */
export function getGachaConfig(game: string, type: string = 'character'): GachaProbability {
  if (game === 'zenless') {
    return GACHA_CONFIGS.zenless[type as 'character' | 'weapon'] || GACHA_CONFIGS.zenless.character;
  }
  return GACHA_CONFIGS[game as keyof typeof GACHA_CONFIGS] as GachaProbability;
}

/**
 * 计算指定抽数的 5 星概率
 * @param pity 当前垫抽数
 * @param config 抽卡概率配置
 * @returns 5 星概率
 */
export function calculate5StarProbability(pity: number, config: GachaProbability): number {
  if (pity >= config.hardPity) {
    return 1.0;
  }
  
  if (config.softPityRate.length > 0) {
    return config.softPityRate[pity - 1] || config.baseRate;
  }
  
  if (pity >= config.pityStart) {
    return config.baseRate + (pity - config.pityStart + 1) * config.rateIncrease;
  }
  
  return config.baseRate;
}

/**
 * 模拟抽卡过程
 * @param count 抽卡次数
 * @param config 抽卡概率配置
 * @returns 抽卡结果数组
 */
export function simulateGacha(count: number, config: GachaProbability): { pity: number; is5Star: boolean }[] {
  const results: { pity: number; is5Star: boolean }[] = [];
  let currentPity = 0;
  
  for (let i = 0; i < count; i++) {
    currentPity++;
    const probability = calculate5StarProbability(currentPity, config);
    const is5Star = Math.random() < probability;
    
    results.push({ pity: currentPity, is5Star });
    
    if (is5Star) {
      currentPity = 0;
    }
  }
  
  return results;
}

/**
 * 计算抽卡统计数据
 * @param records 抽卡记录
 * @returns 统计结果
 */
export function calculateGachaStats(records: GachaRecord[]) {
  const totalPulls = records.length;
  const fiveStars = records.filter(r => r.rarity === 5);
  const fourStars = records.filter(r => r.rarity === 4);
  
  const fiveStarRate = fiveStars.length / totalPulls;
  const fourStarRate = fourStars.length / totalPulls;
  
  // 计算平均垫抽数
  const pityCounts = fiveStars.map(r => r.pity);
  const averagePity = pityCounts.length > 0 ? pityCounts.reduce((a, b) => a + b, 0) / pityCounts.length : 0;
  
  // 计算最大垫抽数
  const maxPity = pityCounts.length > 0 ? Math.max(...pityCounts) : 0;
  
  // 计算限定角色获取率
  const limited5Stars = fiveStars.filter(r => r.isLimited);
  const limitedRate = limited5Stars.length / fiveStars.length;
  
  return {
    totalPulls,
    fiveStars: fiveStars.length,
    fourStars: fourStars.length,
    threeStars: totalPulls - fiveStars.length - fourStars.length,
    fiveStarRate,
    fourStarRate,
    averagePity,
    maxPity,
    limitedRate
  };
}

/**
 * 生成抽卡概率曲线数据
 * @param config 抽卡概率配置
 * @returns 概率曲线数据
 */
export function generateProbabilityCurve(config: GachaProbability) {
  const data = [];
  for (let pity = 1; pity <= config.hardPity; pity++) {
    data.push({
      pity,
      probability: calculate5StarProbability(pity, config) * 100
    });
  }
  return data;
}