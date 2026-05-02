import axios from 'axios';
import type { EnkaResponse, GachaUrlParams, GachaRecord, Relic, DriveDisk, UIGFData, CacheItem } from '../types';
import { gameData } from '../utils/localization';

// 类型声明
declare var require: any;
declare var process: any;

// 仅在非浏览器环境中导入 Node.js 模块
let fs: any;
let path: any;
let os: any;
if (typeof window === 'undefined') {
  fs = require('fs');
  path = require('path');
  os = require('os');
}

// Enka.Network API 基础 URL（使用本地代理）
const ENKA_API_BASE = '/enka-api/api';



// 缓存管理
const cache = new Map<string, CacheItem>();

/**
 * 从本地存储加载所有玩家数据到内存缓存
 */
export async function preloadPlayerData(): Promise<void> {
  try {
    const { getCacheStatus } = await import('../utils/storage');
    const status = await getCacheStatus();
    console.log('Preloading player data from local storage:', status);
  } catch (error) {
    console.warn('Failed to preload player data:', error);
  }
}

/**
 * 检测是否在浏览器环境中（非 Electron）
 */
function isBrowser(): boolean {
  // 检查是否在浏览器环境中
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  
  // 检查是否在 Electron 环境中
  const isElectron = (
    // 方法 1: 检查 navigator.userAgent
    navigator.userAgent.includes('Electron') ||
    // 方法 2: 检查 window.electron
    !!(window as any).electron ||
    // 方法 3: 检查 window.process
    (typeof (window as any).process === 'object' && (window as any).process.versions && (window as any).process.versions.electron)
  );
  
  // 如果是 Electron 环境，返回 false，因为 Electron 可以访问 Node.js 模块
  if (isElectron) {
    console.log('Running in Electron environment');
    return false;
  }
  
  // 否则，返回 true，表示在纯浏览器环境中
  return true;
}

/**
 * 根据平台返回 LocalLow 或等效日志根目录
 */
export function getLocalLowRoot(): string | null {
  // 在浏览器环境中返回 null
  if (isBrowser()) {
    console.warn('Cannot access file system in browser environment');
    return null;
  }
  
  try {
    const home = os?.homedir();
    if (!home) return null;
    
    const platform = typeof process !== 'undefined' ? process.platform : '';
    if (platform === 'win32') {
      return path?.join(home, 'AppData', 'LocalLow');
    } else if (platform === 'darwin') {
      return path?.join(home, 'Library', 'Logs');
    }
  } catch (error) {
    console.error('Error getting local low root:', error);
  }
  return null;
}

/**
 * 从 Player.log 中用正则匹配出实际游戏安装目录
 */
export function getGameInstallPath(gameType: 'starrail' | 'zenless' | 'genshin' | 'wuthering' | 'endfield' = 'starrail'): string | null {
  // 在浏览器环境中返回 null
  if (isBrowser()) {
    console.warn('Cannot access file system in browser environment');
    return null;
  }
  
  console.log(`从 Player.log 中查找 ${gameType} 安装目录`);
  const root = getLocalLowRoot();
  if (!root) return null;

  try {
    const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games', 'Hypergryph'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i,
      wuthering: /Wuthering Waves|鸣潮/i,
      endfield: /Arknights Endfield|明日方舟：终末地/i
    };
    console.log(gamePatterns[gameType]);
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
            regex = /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)(?:[\\/][^\\/\r\n]*)?/i;
            break;
          case 'genshin':
            // 修复：同时兼容国服 YuanShen_Data 和国际服 GenshinImpact_Data
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?(?:GenshinImpact_Data|YuanShen_Data))[\\/]/i;
            break;
          case 'wuthering':
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?Wuthering Waves_Data)[\\/]/i;
            break;
          case 'endfield':
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?ArknightsEndfield_Data)[\\/]/i;
            break;
          default:
            return null;
        }

        const match = content.match(regex);
        if (match && match[1]) {
          console.log(`找到游戏安装路径: ${match[1]}`);
          return match[1] + path.sep;
        }
      }
    }
  } catch (error) {
    console.error('Error getting game install path:', error);
  }
  console.log('无法找到游戏安装路径');
  return null;
}

/**
 * 从缓存文件 data_2 提取 URL
 */
export function getUrlFromCache(gameType: 'starrail' | 'zenless' | 'genshin' | 'wuthering' | 'endfield' = 'starrail'): string | null {
  // 在浏览器环境中返回 null
  if (isBrowser()) {
    console.warn('Cannot access file system in browser environment');
    return null;
  }
  
  console.log(`从缓存文件 data_2 中提取 URL`);
  const installPath = getGameInstallPath(gameType);
  if (!installPath) return null;
  
  try {
    const wc = path?.join(installPath, 'webCaches');
    if (!wc || !fs?.existsSync(wc)) return null;
    const versions = fs?.readdirSync(wc)
      .filter((v: string) => /^\d+\.\d+\.\d+\.\d+$/.test(v))
      .sort().reverse();
    if (!versions || !versions.length) return null;
    const cacheFile = path?.join(wc, versions[0], 'Cache', 'Cache_Data', 'data_2');
    if (!cacheFile || !fs?.existsSync(cacheFile)) return null;
    const raw = fs?.readFileSync(cacheFile, 'utf-8');
    if (!raw) return null;
    const parts = raw.split('1/0/');
    for (let i = parts.length - 1; i >= 0; i--) {
      const ln = parts[i];
      if (ln.startsWith('http') && ln.includes('getGachaLog')) {
        return ln.split('\0')[0];
      }
    }
  } catch (error) {
    console.error('Error getting URL from cache:', error);
  }
  return null;
}

/**
 * 回退：从 Player.log 中用正则匹配 URL
 */
export function getUrlFromLog(
  gameType: 'starrail' | 'zenless' | 'genshin' = 'starrail'
): string | null {
  // 在浏览器环境中返回 null
  if (isBrowser()) {
    console.warn('Cannot access file system in browser environment');
    return null;
  }
  
  console.log(`回退，从从 Player.log 中匹配 URL`);
  const root = getLocalLowRoot();
  if (!root) return null;
  
  try {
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

        let match: RegExpExecArray | null;
        while ((match = urlRegex.exec(txt))) {
          // 找到 URL
          return match[0];
        }
      }
    }
  } catch (error) {
    console.error('Error getting URL from log:', error);
  }
  return null;
}

/**
 * 获取并 sanitize 基础 URL
 */
export async function getGachaUrl(url?: string, gameType: 'starrail' | 'zenless' | 'genshin' = 'starrail'): Promise<string> {
  // 如果提供了 URL，直接使用
  if (url) {
    return sanitizeUrl(url);
  }
  
  // 检查是否在浏览器环境中
  if (isBrowser()) {
    throw new Error('在浏览器环境中无法自动获取抽卡记录 URL，请手动输入 URL');
  }
  
  // 检查是否在 Electron 环境中
  const isElectron = (
    navigator.userAgent.includes('Electron') ||
    !!(window as any).electron ||
    (typeof (window as any).process === 'object' && (window as any).process.versions && (window as any).process.versions.electron)
  );
  
  if (isElectron) {
    // 在 Electron 环境中，通过 window.electron.ipcRenderer 调用主进程的 getGachaUrl 函数
    console.log('Electron environment: Calling main process for gacha URL');
    try {
      // 检查 window.electron 是否存在
      if ((window as any).electron && (window as any).electron.ipcRenderer) {
        const gachaUrl = await (window as any).electron.ipcRenderer.invoke('getGachaUrl', gameType);
        console.log('Electron environment: Got gacha URL from main process:', gachaUrl);
        return gachaUrl;
      } else {
        // 回退：尝试使用全局的 ipcRenderer
        if ((window as any).ipcRenderer) {
          const gachaUrl = await (window as any).ipcRenderer.invoke('getGachaUrl', gameType);
          console.log('Electron environment: Got gacha URL from main process (fallback):', gachaUrl);
          return gachaUrl;
        } else {
          throw new Error('Electron IPC renderer not available');
        }
      }
    } catch (error) {
      console.error('Electron environment: Error getting gacha URL from main process:', error);
      throw error;
    }
  } else {
    // 在 Node.js 环境中，直接调用本地函数
    const raw = getUrlFromCache(gameType) || getUrlFromLog(gameType);
    if (!raw) {
      throw new Error('无法提取抽卡记录 URL');
    }
    return sanitizeUrl(raw);
  }
}

/**
 * 只保留核心参数并重建基础 URL
 */
export function sanitizeUrl(rawUrl: string): string {
  try {
    const urlObj = new URL(rawUrl);
    const gameBiz = urlObj.searchParams.get('game_biz');
    console.log(`game_biz: ${gameBiz}`);

    if (!gameBiz) {
      throw new Error('Missing game_biz parameter');
    }

    // 每个游戏保留的参数列表
    const keepParamsMap: Record<string, string[]> = {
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
    console.error(`Invalid URL format: ${rawUrl}`, err);
    throw new Error('Invalid URL format or unsupported game_biz');
  }
}

/**
 * 从抽卡记录 URL 中提取游戏类型
 */
export function getGameTypeFromUrl(url: string): 'genshin' | 'starrail' | 'zenless' | null {
  try {
    const urlObj = new URL(url);
    const gameBiz = urlObj.searchParams.get('game_biz');
    switch (gameBiz) {
      case 'hk4e_cn':
        return 'genshin';
      case 'hkrpg_cn':
        return 'starrail';
      case 'nap_cn':
        return 'zenless';
      default:
        return null;
    }
  } catch (err) {
    return null;
  }
}



// 圣遗物属性 Key 映射 (针对 reliquary 对象中的 mainPropId/appendPropId)
const RELIQUARY_PROP_MAP: Record<string, string> = {
  'FIGHT_PROP_HP': '生命值',
  'FIGHT_PROP_HP_PERCENT': '生命值百分比',
  'FIGHT_PROP_ATTACK': '攻击力',
  'FIGHT_PROP_ATTACK_PERCENT': '攻击力百分比',
  'FIGHT_PROP_DEFENSE': '防御力',
  'FIGHT_PROP_DEFENSE_PERCENT': '防御力百分比',
  'FIGHT_PROP_CRITICAL': '暴击率',
  'FIGHT_PROP_CRITICAL_HURT': '暴击伤害',
  'FIGHT_PROP_CHARGE_EFFICIENCY': '元素充能效率',
  'FIGHT_PROP_ELEMENT_MASTERY': '元素精通',
  'FIGHT_PROP_PHYSICAL_ADD_HURT': '物理伤害加成',
  'FIGHT_PROP_FIRE_ADD_HURT': '火元素伤害加成',
  'FIGHT_PROP_ELEC_ADD_HURT': '雷元素伤害加成',
  'FIGHT_PROP_WATER_ADD_HURT': '水元素伤害加成',
  'FIGHT_PROP_GRASS_ADD_HURT': '草元素伤害加成',
  'FIGHT_PROP_WIND_ADD_HURT': '风元素伤害加成',
  'FIGHT_PROP_ROCK_ADD_HURT': '岩元素伤害加成',
  'FIGHT_PROP_ICE_ADD_HURT': '冰元素伤害加成'
};

// 星穹铁道属性映射表
export const HSR_PROP_MAP: Record<string, string> = {
  // 基础属性
  "BaseHP": "基础生命值",
  "BaseAttack": "基础攻击力",
  "BaseDefence": "基础防御力",
  "HPDelta": "生命值",
  "HPAddedRatio": "生命值百分比",
  "AttackDelta": "攻击力",
  "AttackAddedRatio": "攻击力百分比",
  "DefenceDelta": "防御力",
  "DefenceAddedRatio": "防御力百分比",
  "SpeedDelta": "速度",
  "CriticalChance": "暴击率",
  "CriticalDamage": "暴击伤害",
  "CriticalDamageBase": "暴击伤害", // 主词条用
  "CriticalChanceBase": "暴击率",   // 主词条用
  
  // 进阶属性
  "BreakDamageAddedRatio": "击破特攻",
  "BreakDamageAddedRatioBase": "击破特攻",
  "StatusProbability": "效果命中",
  "StatusResistance": "效果抵抗",
  "SPRatioBase": "能量恢复效率",
  "HealExp": "治疗量加成",
  
  // 元素伤害加成
  "PhysicalAddedRatio": "物理属性伤害加成",
  "FireAddedRatio": "火属性伤害加成",
  "IceAddedRatio": "冰属性伤害加成",
  "ThunderAddedRatio": "雷属性伤害加成",
  "WindAddedRatio": "风属性伤害加成",
  "QuantumAddedRatio": "量子属性伤害加成",
  "ImaginaryAddedRatio": "虚数属性伤害加成",
  "AllDamageTypeAddedRatio": "全属性伤害加成"
};

// 绝区零属性映射表
export const ZZZ_PROP_MAP: Record<string, string> = {
  "HP": "生命值",
  "Attack": "攻击力",
  "Defense": "防御力",
  "CriticalRate": "暴击率",
  "CriticalDamage": "暴击伤害",
  "Evasion": "闪避值",
  "SkillHaste": "技能急速",
  "ElementalMastery": "元素精通"
};

// 鸣潮属性映射表
export const WW_PROP_MAP: Record<string, string> = {
  "MaxHP": "生命值",
  "Attack": "攻击力",
  "Defense": "防御力",
  "CriticalRate": "暴击率",
  "CriticalDamage": "暴击伤害",
  "EnergyRecharge": "能量恢复",
  "ElementalMastery": "元素精通"
};

// 圣遗物槽位映射
const ARTIFACT_SLOT_MAP = {
  EQUIP_BRACER: '生之花',
  EQUIP_NECKLACE: '死之羽',
  EQUIP_SHOES: '时之沙',
  EQUIP_RING: '空之杯',
  EQUIP_DRESS: '理之冠'
};

// 星铁遗器槽位映射
const HSR_RELIC_SLOT_MAP = {
  1: '头部',
  2: '手部',
  3: '躯干',
  4: '脚部',
  5: '位面球',
  6: '连结绳'
};

/**
 * 获取玩家数据
 * @param uid 玩家 UID
 * @param game 游戏类型
 * @returns 玩家数据
 */
export async function getPlayerData(uid: string, game: string): Promise<EnkaResponse> {
  // 转换游戏类型为 API 路径格式
  const gamePrefix = game === 'genshin' ? '' : `/${game === 'starrail' ? 'hsr' : game === 'zenless' ? 'zzz' : game === 'wuthering' ? 'ww' : game}`;
  const cacheKey = `${game}:${uid}:full`;
  
  // 检查内存缓存
  const cached = cache.get(cacheKey);
  if (cached && Date.now() < cached.expiry) {
    return cached.data;
  }
  
  // 尝试从本地存储读取数据
  try {
    const { getPlayerData: getLocalPlayerData } = await import('../utils/storage');
    const localData = await getLocalPlayerData(uid, game);
    if (localData) {
      console.log('Loaded player data from local storage');
      // 设置内存缓存
      const expiry = Date.now() + (localData.ttl * 1000);
      cache.set(cacheKey, { data: localData, expiry });
      return localData;
    }
  } catch (localError) {
    console.warn('Failed to load player data from local storage:', localError);
  }
  
  // 从网络获取数据
  try {
    const url = `${ENKA_API_BASE}${gamePrefix}/uid/${uid}`;
    
    const response = await axios.get<EnkaResponse>(url, {
      timeout: 30000 // 增加到 30 秒超时
    });
    
    // 设置内存缓存
    const expiry = Date.now() + (response.data.ttl * 1000);
    cache.set(cacheKey, { data: response.data, expiry });
    
    // 保存到本地存储
    try {
      const { savePlayerData } = await import('../utils/storage');
      await savePlayerData(uid, game, response.data);
      console.log('Player data saved to local storage');
      
      // 提取并保存角色数据
      if (response.data.avatars || response.data.characters) {
        const characters = response.data.avatars || response.data.characters;
        for (const character of characters) {
          const characterId = character.id || character.avatarId || character.characterId;
          if (characterId) {
            try {
              const ipcRenderer = (window as any).ipcRenderer || (window as any).electron?.ipcRenderer;
              if (ipcRenderer) {
                await ipcRenderer.invoke('saveCharacterData', {
                  uid,
                  game,
                  characterId: characterId.toString(),
                  data: character
                });
                console.log(`Character data saved for ${characterId}`);
              }
            } catch (error) {
              console.warn('Failed to save character data:', error);
            }
          }
        }
      }
    } catch (storageError) {
      console.warn('Failed to save player data to local storage:', storageError);
    }
    
    return response.data;
  } catch (error: any) {
    // 处理不同的 HTTP 状态码
    if (error.response) {
      const status = error.response.status;
      switch (status) {
        case 400:
          throw new Error('UID 格式错误');
        case 404:
          throw new Error('玩家不存在（可能是 UID 输入错误或未开启角色展柜）');
        case 424:
          throw new Error('游戏正在维护或版本更新，暂时无法查询');
        case 429:
          throw new Error('请求频率过高，请稍后再试');
        case 500:
        case 503:
          throw new Error('服务器压力过大，请稍后再试');
        default:
          throw new Error(`获取数据失败：${status}`);
      }
    } else if (error.request) {
      console.error('请求已发送但没有收到响应');
      throw new Error('网络连接失败，请检查网络设置');
    } else {
      throw new Error('获取数据失败：' + error.message);
    }
  }
}

/**
 * 清理过期缓存
 */
export function clearExpiredCache(): void {
  const now = Date.now();
  for (const [key, value] of cache.entries()) {
    if (now > value.expiry) {
      cache.delete(key);
    }
  }
}

/**
 * 获取缓存状态
 * @returns 缓存大小和过期时间信息
 */
export function getCacheStatus(): {
  size: number;
  entries: Array<{ key: string; expiry: number; timeLeft: number }>
} {
  const now = Date.now();
  const entries = Array.from(cache.entries()).map(([key, value]) => ({
    key,
    expiry: value.expiry,
    timeLeft: Math.max(0, Math.floor((value.expiry - now) / 1000))
  }));
  
  return {
    size: cache.size,
    entries
  };
}

/**
 * 解析战斗属性
 * @param props 原始属性数据
 * @param game 游戏类型
 * @returns 解析后的属性对象
 */
export function parseFightProps(props: any, game: string): Record<string, any> {
  switch (game) {
    case 'starrail':
    case 'hsr':
      return parseHsrProperties(props);
    case 'zenless':
    case 'zzz':
      return parseZzzProperties(props);
    case 'wuthering':
    case 'ww':
      return parseWwProperties(props);
    case 'genshin':
    default:
      return parseGenshinProperties(props);
  }
}

/**
 * 解析原神角色属性
 * @param props 原始属性数据
 * @returns 解析后的属性对象
 */
export function parseGenshinProperties(props: any): Record<string, number> {
  // 需要显示在面板上的属性 ID 白名单，按照指定顺序排列
  const displayOrder = [
    { id: 2000, name: '生命值' },
    { id: 2001, name: '攻击力' },
    { id: 2002, name: '防御力' },
    { id: 20, name: '暴击率' },
    { id: 22, name: '暴击伤害' },
    { id: 23, name: '元素充能效率' },
    { id: 28, name: '元素精通' },
    { id: 30, name: '物理伤害加成' },
    { id: 40, name: '火元素伤害加成' },
    { id: 41, name: '雷元素伤害加成' },
    { id: 42, name: '水元素伤害加成' },
    { id: 43, name: '草元素伤害加成' },
    { id: 44, name: '风元素伤害加成' },
    { id: 45, name: '岩元素伤害加成' },
    { id: 46, name: '冰元素伤害加成' }
  ];

  // 百分比类属性 ID（需要 * 100）
  const percentProps = [20, 22, 23, 30, 40, 41, 42, 43, 44, 45, 46];

  const result: Record<string, number> = {};

  // 按照指定顺序处理属性
  for (const { id, name } of displayOrder) {
    if (props[id]) {
      result[name] = percentProps.includes(id) ? props[id] * 100 : props[id];
    }
  }
  
  return result;
}

/**
 * 解析星铁角色属性
 * @param avatar 角色数据
 * @returns 解析后的属性对象
 */
export function parseHsrProperties(avatar: any) {
  // 星铁的属性在 avatar.properties 数组中
  const props: Record<string, any> = {};
  
  if (avatar.properties) {
    avatar.properties.forEach((p: any) => {
      // p.type 是属性名 (如 "MaxHP"), p.value 是基础值, p.added 是加成值
      const key = HSR_PROP_MAP[p.type] || p.type;
      props[key] = {
        base: p.value || 0,
        add: p.added || 0,
        total: (p.value || 0) + (p.added || 0)
      };
    });
  }
  return props;
}

/**
 * 解析绝区零角色属性
 * @param props 原始属性数据
 * @returns 解析后的属性对象
 */
export function parseZzzProperties(props: any): Record<string, any> {
  const result: Record<string, any> = {};
  
  if (props) {
    props.forEach((p: any) => {
      const key = ZZZ_PROP_MAP[p.type] || p.type;
      result[key] = {
        base: p.value || 0,
        add: p.added || 0,
        total: (p.value || 0) + (p.added || 0)
      };
    });
  }
  
  return result;
}

/**
 * 解析鸣潮角色属性
 * @param props 原始属性数据
 * @returns 解析后的属性对象
 */
export function parseWwProperties(props: any): Record<string, any> {
  const result: Record<string, any> = {};
  
  if (props) {
    props.forEach((p: any) => {
      const key = WW_PROP_MAP[p.type] || p.type;
      result[key] = {
        base: p.value || 0,
        add: p.added || 0,
        total: (p.value || 0) + (p.added || 0)
      };
    });
  }
  
  return result;
}

/**
 * 获取圣遗物槽位名称
 * @param slot 槽位 ID
 * @returns 槽位名称
 */
export function getArtifactSlotName(slot: string): string {
  return ARTIFACT_SLOT_MAP[slot as keyof typeof ARTIFACT_SLOT_MAP] || slot;
}

/**
 * 获取星铁遗器槽位名称
 * @param slot 槽位 ID
 * @returns 槽位名称
 */
export function getHsrRelicSlotName(slot: number): string {
  return HSR_RELIC_SLOT_MAP[slot as keyof typeof HSR_RELIC_SLOT_MAP] || `槽位 ${slot}`;
}

/**
 * 获取圣遗物属性名称
 * @param propId 属性 ID
 * @returns 属性名称
 */
export function getArtifactPropName(propId: string): string {
  return RELIQUARY_PROP_MAP[propId] || propId.replace('FIGHT_PROP_', '').replace('_', ' ');
}

export function getArtifactPropType(propId: string): string {
  const typeMap: Record<string, string> = {
    'FIGHT_PROP_HP': 'hp',
    'FIGHT_PROP_HP_PERCENT': 'hp',
    'FIGHT_PROP_ATTACK': 'atk',
    'FIGHT_PROP_ATTACK_PERCENT': 'atk',
    'FIGHT_PROP_DEFENSE': 'def',
    'FIGHT_PROP_DEFENSE_PERCENT': 'def',
    'FIGHT_PROP_CRITICAL': 'crit_rate',
    'FIGHT_PROP_CRITICAL_HURT': 'crit_dmg',
    'FIGHT_PROP_CHARGE_EFFICIENCY': 'er',
    'FIGHT_PROP_ELEMENT_MASTERY': 'em',
    'FIGHT_PROP_PHYSICAL_ADD_HURT': 'physical_dmg',
    'FIGHT_PROP_FIRE_ADD_HURT': 'pyro_dmg',
    'FIGHT_PROP_ELEC_ADD_HURT': 'electro_dmg',
    'FIGHT_PROP_WATER_ADD_HURT': 'hydro_dmg',
    'FIGHT_PROP_GRASS_ADD_HURT': 'dendro_dmg',
    'FIGHT_PROP_WIND_ADD_HURT': 'anemo_dmg',
    'FIGHT_PROP_ROCK_ADD_HURT': 'geo_dmg',
    'FIGHT_PROP_ICE_ADD_HURT': 'cryo_dmg'
  };
  return typeMap[propId] || 'unknown';
}

/**
 * 解析抽卡记录 URL
 * @param url 抽卡记录 URL
 * @returns 解析后的参数
 */
export function parseGachaUrl(url: string): GachaUrlParams | null {
  const regex = /https:\/\/aki-gm-resources-oversea\.aki-game\.net\/aki\/gacha\/index\.html#\/record.*player_id=([^&]+).*svr_id=([^&]+).*record_id=([^&]+)/;
  const match = url.match(regex);
  
  if (match) {
    return {
      player_id: match[1],
      svr_id: match[2],
      record_id: match[3]
    };
  }
  
  return null;
}

/**
 * 单页抓取抽卡记录 with 重试
 * @param base 基础 URL
 * @param poolKey 抽卡池类型
 * @param poolName 抽卡池名称
 * @param page 页码
 * @param size 每页大小
 * @param endId 结束 ID
 * @param retry 重试次数
 * @returns 抽卡记录列表
 */
export async function fetchGachaPage(
  base: string,
  poolKey: string,
  poolName: string,
  page: number,
  size: number,
  endId: string,
  retry = 3
): Promise<{ list: any[]; uid: string; region: string; region_time_zone: string }> {
  const urlObj = new URL(base);
  urlObj.searchParams.set('gacha_type', poolKey);
  urlObj.searchParams.set('page', String(page));
  urlObj.searchParams.set('size', String(size));
  if (endId) {
    urlObj.searchParams.set('end_id', endId);
  }
  const url = urlObj.toString();
  
  // 检查是否在 Electron 环境中
  const isElectron = (
    navigator.userAgent.includes('Electron') ||
    !!(window as any).electron ||
    (typeof (window as any).process === 'object' && (window as any).process.versions && (window as any).process.versions.electron)
  );
  
  try {
    let resp;
    if (isElectron) {
      // 在 Electron 环境中，通过 IPC 调用主进程发送网络请求
      console.log('Electron environment: Sending network request via main process');
      if ((window as any).electron && (window as any).electron.ipcRenderer) {
        resp = await (window as any).electron.ipcRenderer.invoke('fetchGachaPage', url);
      } else if ((window as any).ipcRenderer) {
        resp = await (window as any).ipcRenderer.invoke('fetchGachaPage', url);
      } else {
        throw new Error('Electron IPC renderer not available');
      }
    } else {
      // 在浏览器环境中，使用 axios 发送网络请求
      resp = await axios.get(url, {
        timeout: 30000
      });
    }
    
    // 统一处理响应
    const responseData = isElectron ? resp : resp.data;
    if (responseData.retcode !== 0) {
      const retcode = responseData.retcode;
      let errorMsg = `retcode=${retcode}`;
      switch (retcode) {
        case -100:
          errorMsg = '请求参数错误: 检查URL中是否缺少必填参数或参数格式错误';
          break;
        case -101:
          errorMsg = '认证失败: authkey无效/过期，请登录游戏打开抽卡记录页面获取最新的authkey';
          break;
        case -102:
          errorMsg = '账号权限异常或封禁: 请检查账号安全状态';
          break;
        case -103:
          errorMsg = '接口访问频率过高: 请稍后重试';
          break;
        case -104:
          errorMsg = '服务器维护或临时故障: 请稍后重试';
          break;
        case -105:
          errorMsg = '数据解析失败: 可能是游戏版本更新导致';
          break;
        case -106:
          errorMsg = '请求超时: 请检查网络连接';
          break;
        case -107:
          errorMsg = '请求路径错误: 确认接口URL是否更新';
          break;
        case -108:
          errorMsg = '客户端版本过低: 请更新游戏客户端';
          break;
        case -110:
          errorMsg = '系统内部错误: 服务器端异常';
          break;
      }
      console.error(`获取抽卡记录失败: ${errorMsg}`);
      throw new Error(errorMsg);
    }
    console.log(`成功获取 ${poolName} 第 ${page} 页`);
    return responseData.data;
  } catch (err: any) {
    if (retry > 0) {
      await new Promise(r => setTimeout(r, 500));
      return fetchGachaPage(base, poolKey, poolName, page, size, endId, retry - 1);
    }
    console.error(`获取 ${poolName} 第 ${page} 页失败: ${err.message}`);
    throw new Error(`卡池 ${poolName} 抓取失败: ${err.message}`);
  }
}

/**
 * 根据 URL 从网络抓取指定记录
 * @param url 抽卡记录 URL
 * @param gameType 游戏类型
 * @returns 抽卡记录列表
 */
export async function getGachaRecordsByUrl(url: string, gameType: 'genshin' | 'starrail' | 'zenless' = 'starrail'): Promise<GachaRecord[]> {
  let base: string;
  try {
    base = sanitizeUrl(url);
  } catch (err) {
    throw new Error('你不是在乱填吧？');
  }

  const pools = gameType === 'zenless' ? [
    { key: '2002', name: '独家频段' },
    { key: '3002', name: '音擎频段' },
    { key: '1001', name: '常驻频段' },
    { key: '5001', name: '邦布频段' }
  ] : gameType === 'genshin' ? [
    { key: '301', name: '角色活动祈愿' },
    { key: '302', name: '武器活动祈愿' },
    { key: '200', name: '常驻祈愿' },
    { key: '100', name: '新手祈愿' }
  ] : [
    { key: '11', name: '角色活动跃迁' },
    { key: '12', name: '光锥活动跃迁' },
    { key: '1', name: '常驻跃迁' },
    { key: '2', name: '新手跃迁' },
  ];

  const allRecords: GachaRecord[] = [];
  let uid: string | null = null;

  for (const p of pools) {
    let page = 1;
    let endId = '0';
    let hasMore = true;

    while (hasMore) {
      let fetchResult: any;
      try {
        fetchResult = await fetchGachaPage(
          base, p.key, p.name, page, 20, endId
        );
      } catch (err) {
        console.error(`获取 ${p.name} 第 ${page} 页记录失败:`, err);
        break;
      }

      // 安全提取 list
      let list: any[] = fetchResult.list || [];
      if (list.length === 0) break;

      // For zenless, map rank_type from 2,3,4 to 3,4,5
      if (gameType === 'zenless') {
        list = list.map(item => {
          const rankMap: Record<string, string> = { '2': '3', '3': '4', '4': '5' };
          const rankType = String(item.rank_type);
          return {
            ...item,
            rank_type: rankMap[rankType] || rankType
          };
        });
      }

      // 从首条记录中提取 uid
      const fetchedUid = list[0].uid;
      if (!uid) {
        uid = fetchedUid;
        console.log(`提取到 UID: ${uid}`);
      }

      // 转换为 GachaRecord 格式
      const records: GachaRecord[] = list.map(item => ({
        id: item.id,
        time: item.time,
        name: item.name,
        type: item.item_type || '未知',
        rarity: parseInt(item.rank_type),
        pity: 0, // 需要计算
        isNew: item.is_new === '1',
        isLimited: item.is_limited === '1',
        item_id: item.item_id,
        gacha_type: item.gacha_type,
        rank_type: item.rank_type,
        gacha_id: item.gacha_id,
        uid: item.uid
      }));

      // 计算保底次数
      let currentPity = 1;
      for (let i = records.length - 1; i >= 0; i--) {
        records[i].pity = currentPity;
        if (records[i].rarity === 5) {
          currentPity = 1;
        } else {
          currentPity++;
        }
      }

      allRecords.push(...records);

      if (list.length < 20) {
        hasMore = false;
      } else {
        endId = list[list.length - 1].id;
        page++;
      }
    }
  }

  if (!uid) {
    throw new Error('无法从记录中提取用户ID');
  }

  // 按时间排序
  return allRecords.sort((a, b) => 
    new Date(a.time).getTime() - new Date(b.time).getTime()
  );
}

/**
 * 获取抽卡记录（兼容旧接口）
 * @param params 抽卡记录参数
 * @param game 游戏类型
 * @returns 抽卡记录列表
 */
export async function getGachaRecords(params: GachaUrlParams, game: string = 'genshin'): Promise<GachaRecord[]> {
  try {
    // 验证参数
    if (!params || !params.player_id || !params.svr_id || !params.record_id) {
      throw new Error('无效的抽卡记录参数');
    }
    
    // 根据游戏类型构建不同的 API 请求
    let url = '';
    switch (game) {
      case 'genshin':
        url = `https://api.genshin.dev/gacha/${params.player_id}/${params.svr_id}/${params.record_id}`;
        break;
      case 'starrail':
        url = `https://api.honkai.dev/gacha/${params.player_id}/${params.svr_id}/${params.record_id}`;
        break;
      case 'zenless':
        url = `https://api.zenless.dev/gacha/${params.player_id}/${params.svr_id}/${params.record_id}`;
        break;
      default:
        throw new Error('不支持的游戏类型');
    }
    
    const response = await axios.get<GachaRecord[]>(url, {
      timeout: 30000
    });
    
    return response.data;
  } catch (error) {
    console.error('Error fetching gacha records:', error);
    // 失败时抛出错误，让前端显示未获取到的提示
    throw new Error('获取抽卡记录失败，请检查网络连接或稍后重试');
  }
}

/**
 * 导出抽卡记录为 UIGF/SRGF 格式
 * @param records 抽卡记录列表
 * @param game 游戏类型
 * @param uid 玩家 UID
 * @returns 格式化的 JSON 字符串
 */
export function exportGachaRecords(records: GachaRecord[], game: string, uid: string): string {
  const format = game === 'genshin' ? 'UIGF' : 'SRGF';
  
  const exportData: UIGFData = {
    format,
    version: 'v2.3',
    info: {
      uid,
      lang: 'zh-cn',
      export_time: new Date().toISOString()
    },
    list: records
  };
  
  return JSON.stringify(exportData, null, 2);
}

/**
 * 导入抽卡记录
 * @param data 格式化的 JSON 字符串
 * @returns 抽卡记录列表
 */
export function importGachaRecords(data: string): GachaRecord[] {
  try {
    const parsed = JSON.parse(data) as UIGFData;
    return parsed.list || [];
  } catch (error) {
    console.error('Error importing gacha records:', error);
    throw new Error('Failed to import gacha records');
  }
}

/**
 * 格式化星铁数值
 * @param type 属性类型
 * @param value 属性值
 * @returns 格式化后的字符串
 */
export function formatHsrValue(type: string, value: number): string {
  // 速度和固定值不乘 100
  const isFlat = ["SpeedDelta", "HPDelta", "AttackDelta", "DefenceDelta"].includes(type);
  
  if (isFlat) {
    return Math.floor(value).toString();
  } else {
    // 百分比保留一位小数，使用丢弃尾数的方式
    const multiplied = value * 100;
    const floored = Math.floor(multiplied * 10) / 10;
    return floored.toFixed(1) + "%";
  }
}

/**
 * 解析星铁遗器
 * @param relicList 遗器列表
 * @returns 解析后的遗器数据
 */
export function parseHsrRelics(relicList: any[]): Relic[] {
  // 遗器部位类型映射
  const relicTypeMap: Record<number, string> = {
    1: 'HEAD',
    2: 'HAND',
    3: 'BODY',
    4: 'FOOT',
    5: 'NECK',
    6: 'OBJECT'
  };
  
  return relicList.map(relic => {
    const flat = relic._flat;
    // 直接使用 API 返回的 setName，不进行任何转换
    // 确保它是字符串类型，避免 JavaScript 解析大数字时的精度问题
    const setName = typeof flat.setName === 'string' ? flat.setName : flat.setName.toString();
    return {
      slot: relic.type, // 1-6
      type: relicTypeMap[relic.type] || 'HEAD', // 转换为字符串类型
      level: relic.level,
      rarity: relic.tid.toString().startsWith('6') ? 5 : 4, // 简易判断星级
      setName: setName, // 直接使用 API 返回的 setName，确保是字符串
      setId: flat.setID, // 从 API 数据中提取套装 ID
      icon: flat.icon,
      // 主词条
      mainProp: {
        type: flat.props[0].type,
        name: HSR_PROP_MAP[flat.props[0].type] || flat.props[0].type,
        value: formatHsrValue(flat.props[0].type, flat.props[0].value)
      },
      // 副词条
      subProps: flat.props.slice(1).map((p: any) => ({
        type: p.type,
        name: HSR_PROP_MAP[p.type] || p.type,
        value: formatHsrValue(p.type, p.value)
      }))
    };
  });
}

/**
 * 解析绝区零驱动盘
 * @param driveDiskList 驱动盘列表
 * @returns 解析后的驱动盘数据
 */
export function parseZzzDriveDisks(driveDiskList: any[]): DriveDisk[] {
  return driveDiskList.map(disk => ({
    id: disk.id,
    name: disk.name,
    level: disk.level,
    rarity: disk.rarity,
    effects: disk.effects || []
  }));
}

/**
 * 解析星铁角色数据
 * @param avatarData 角色数据
 * @returns 解析后的角色数据
 */
export function parseHsrData(avatarData: any) {
  const relics = parseHsrRelics(avatarData.relicList || []);
  const equipment = avatarData.equipment;
  
  let lightCone = null;
  if (equipment) {
    lightCone = {
      id: equipment.tid,
      level: equipment.level,
      rank: equipment.rank, // 叠影等级 (1-5)
      promotion: equipment.promotion, // 突破等级
      baseStats: equipment._flat.props.map((p: any) => ({
        name: HSR_PROP_MAP[p.type] || p.type,
        value: Math.floor(p.value)
      }))
    };
  }
  
  return {
    relics,
    lightCone
  };
}

/**
 * 拆分属性的基础值和加成值
 * @param fightPropMap 角色属性映射
 * @param propKey 目标属性键（如 FIGHT_PROP_MAX_HP）
 * @returns { base: number, add: number, total: number }
 */
export const splitPropValue = (fightPropMap: Record<string, number>, propKey: string): {
  base: number;
  add: number;
  total: number;
} => {
  // 面板总值 ID 映射到 基础值 ID
  const baseIdMap: Record<string, string> = {
    '2000': '1', // 总生命值 -> 基础生命
    '2001': '4', // 总攻击力 -> 基础攻击
    '2002': '7', // 总防御力 -> 基础防御
  };

  const total = fightPropMap[propKey] || 0;
  const baseId = baseIdMap[propKey];

  if (!baseId) {
    return { base: total, add: 0, total };
  }

  const base = fightPropMap[baseId] || 0;
  const add = total - base;

  return {
    base: Math.round(base),
    add: Math.round(add),
    total: Math.round(total),
  };
};

/**
 * 获取静态资源 URL
 * @param iconName 图标名称
 * @returns 完整的资源 URL
 */
export function getStaticResourceUrl(iconName: string): string {
  return `https://enka.network/ui/${iconName}.png`;
}

/**
 * 获取角色头像 URL
 * @param iconName 图标名称
 * @returns 角色头像 URL
 */
export function getCharacterAvatarUrl(iconName: string): string {
  return `https://enka.network/ui/${iconName}.png`;
}

/**
 * 获取角色侧面图标 URL
 * @param sideIconName 侧面图标名称
 * @returns 角色侧面图标 URL
 */
export function getCharacterSideUrl(sideIconName: string): string {
  return `https://enka.network/ui/${sideIconName}.png`;
}

/**
 * 获取玩家头像 URL
 * @param playerInfo 玩家信息对象
 * @param game 游戏类型
 * @returns 玩家头像 URL
 */
export function getPlayerAvatarUrl(playerInfo: any, game: string): string {
  const BASE_URL = "https://enka.network/ui/";
  
  // 检查 playerInfo 是否存在
  if (!playerInfo) {
    return `${BASE_URL}UI_AvatarIcon_Paimon.png`;
  }
  
  // 转换游戏类型为 API 简称
  const gameApi = game === 'starrail' ? 'hsr' : game === 'zenless' ? 'zzz' : game === 'wuthering' ? 'ww' : game;
  
  if (gameApi === 'genshin') {
    // 1. 适配 4.1 后的新 PFP 系统
    const pfp = playerInfo.profilePicture || {};
    const id = pfp.id || pfp.avatarId || playerInfo.avatarId;
    
    if (id) {
      const idStr = id.toString();
      
      // 2. 尝试在 pfps.json (新头像系统) 中查找
      const pfpsData = gameData.genshin.pfps;
      if (pfpsData && pfpsData[idStr]) {
        const iconPath = (pfpsData[idStr] as { IconPath?: string }).IconPath;
        if (iconPath) {
          // 移除开头的 /ui/ 前缀
          const cleanPath = iconPath.replace(/^\/ui\//, '');
          return `${BASE_URL}${cleanPath}`;
        }
      }
      
      // 3. 尝试在 characters.json (传统角色头像) 中查找
      const charactersData = gameData.genshin.characters;
      const char = charactersData[idStr];
      if (char && char.SideIconName) {
        // 去掉 _Side 后缀以获得正面图
        const fileName = char.SideIconName.replace('_Side', '');
        return `${BASE_URL}${fileName}.png`;
      }
      
      // 4. 回退到使用 profilePicture.id 构造 PFP 头像 URL
      if (pfp.id) {
        return `${BASE_URL}UI_ProfilePictureIcon_${pfp.id}.png`;
      }
    }
  }
  
  if (gameApi === 'hsr') {
    // HSR 需使用 headIcon 字段，并从 pfps.json 中查找
    const iconId = playerInfo.headIcon;
    if (iconId) {
      try {
        // 尝试从 pfps.json 中获取头像
        if (gameData.starrail && gameData.starrail.pfps) {
          const iconIdStr = iconId.toString();
          if (gameData.starrail.pfps[iconIdStr]) {
            const pfp = gameData.starrail.pfps[iconIdStr];
            if (pfp.Icon) {
              // 构建正确的头像 URL，确保没有重复的 /ui/
              let avatarUrl;
              if (pfp.Icon.startsWith('/')) {
                // 如果 Icon 以 / 开头，直接拼接，BASE_URL 已经包含 /ui/
                // 移除 Icon 开头的 / 避免重复的 /
                const cleanIcon = pfp.Icon.substring(1);
                avatarUrl = `https://enka.network/${cleanIcon}`;
              } else {
                // 如果 Icon 不以 / 开头，使用 BASE_URL 拼接
                avatarUrl = `${BASE_URL}${pfp.Icon}`;
              }
              return avatarUrl;
            }
          }
        }
        // 回退到默认的头像 URL 格式
        const avatarUrl = `https://enka.network/ui/hsr/SpriteOutput/AvatarRoundIcon/Avatar/${iconId}.png`;
        return avatarUrl;
      } catch (error) {
        console.error('Error getting HSR avatar:', error);
        // 出错时回退到默认头像
        return `${BASE_URL}UI_AvatarIcon_Unknown.png`;
      }
    }
  }
  
  if (gameApi === 'zzz') {
    // ZZZ 需使用 IconAgent_ 前缀
    const avatarId = playerInfo.avatarId;
    if (avatarId) {
      return `${BASE_URL}IconAgent_${avatarId}.png`;
    }
  }
  
  if (gameApi === 'ww') {
    // WW 需使用特定格式
    const avatarId = playerInfo.avatarId;
    if (avatarId) {
      return `${BASE_URL}IconCharacter_${avatarId}.png`;
    }
  }
  
  // 兜底：返回默认派蒙头像
  return `${BASE_URL}UI_AvatarIcon_Paimon.png`;
}

/**
 * 获取玩家名片头像 URL
 * @param profilePictureId 玩家头像ID
 * @returns 玩家名片头像 URL
 */
export function getPlayerProfilePictureUrl(profilePictureId?: number): string {
  // 官方文档指定的玩家头像URL格式
  if (profilePictureId) {
    return `https://enka.network/ui/UI_ProfilePictureIcon_${profilePictureId}.png`;
  }
  // 兜底：返回默认未知头像
  return `https://enka.network/ui/UI_AvatarIcon_Unknown.png`;
}

/**
 * 批量获取多个玩家数据
 * @param uids 玩家 UID 列表
 * @param game 游戏类型
 * @returns 玩家数据映射
 */
export async function getMultiplePlayerData(uids: string[], game: string): Promise<Record<string, EnkaResponse>> {
  const results: Record<string, EnkaResponse> = {};
  const errors: Record<string, string> = {};
  
  // 并行请求所有 UID
  const promises = uids.map(async (uid) => {
    try {
      const data = await getPlayerData(uid, game);
      results[uid] = data;
    } catch (error: any) {
      errors[uid] = error.message;
    }
  });
  
  await Promise.all(promises);
  
  // 处理错误
  if (Object.keys(errors).length > 0) {
    console.warn('部分 UID 获取失败:', errors);
  }
  
  return results;
}