import axios from 'axios';
import type { GachaRecord } from '../types';

// 定义类型
interface FsModule {
  existsSync: (path: string) => boolean;
  readdirSync: (path: string) => string[];
  readFileSync: (path: string, encoding: string) => string;
}

interface PathModule {
  join: (...paths: string[]) => string;
  sep: string;
}

interface OsModule {
  homedir: () => string;
}

// 浏览器环境的模拟实现
const browserFs: FsModule = {
  existsSync: () => false,
  readdirSync: () => [],
  readFileSync: () => ''
};

const browserPath: PathModule = {
  join: (...args: string[]) => args.join('/'),
  sep: '/'
};

const browserOs: OsModule = {
  homedir: () => ''
};

// 尝试导入 Node.js 模块
let fs: FsModule = browserFs;
let path: PathModule = browserPath;
let os: OsModule = browserOs;

// 动态导入 Node.js 模块（仅在非浏览器环境）
if (typeof window === 'undefined') {
  try {
    // 使用 eval 来避免 TypeScript 错误
    const requireFunc = eval('typeof require !== "undefined" ? require : () => {}');
    const nodeFs = requireFunc('fs');
    const nodePath = requireFunc('path');
    const nodeOs = requireFunc('os');
    if (nodeFs && nodePath && nodeOs) {
      fs = nodeFs;
      path = nodePath;
      os = nodeOs;
    }
  } catch (e) {
    console.warn('Node.js 模块导入失败，使用浏览器模拟实现');
  }
}

/**
 * 游戏类型
 */
export type GameType = 'starrail' | 'zenless' | 'genshin';

/**
 * 抽卡记录参数
 */
export interface GachaUrlParams {
  authkey_ver: string;
  sign_type: string;
  auth_appid: string;
  lang: string;
  authkey: string;
  game_biz: string;
  size: string;
}

/**
 * 抽卡服务
 */
export class GachaService {
  /**
   * 根据平台返回 LocalLow 或等效日志根目录
   */
  private getLocalLowRoot(): string | null {
    const home = os.homedir();
    if (!home) return null;
    
    // 尝试不同平台的路径
    const windowsPath = path.join(home, 'AppData', 'LocalLow');
    const macPath = path.join(home, 'Library', 'Logs');
    
    // 检查路径是否存在
    if (fs.existsSync(windowsPath)) {
      return windowsPath;
    } else if (fs.existsSync(macPath)) {
      return macPath;
    }
    
    return null;
  }

  /**
   * 从 Player.log 中用正则匹配出实际游戏安装目录
   */
  private getGameInstallPath(gameType: GameType = 'starrail'): string | null {
    console.log(`从 Player.log 中查找 ${gameType} 安装目录`);
    const root = this.getLocalLowRoot();
    if (!root) return null;

    const vendors = ['miHoYo', 'Cognosphere'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i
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
            regex = /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)(?:[\\/][^\\/\r\n]*)?/i;
            break;
          case 'genshin':
            regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?GenshinImpact_Data)[\\/]/i;
            break;
        }

        const match = content.match(regex!);
        if (match && match[1]) {
          console.log(`找到游戏安装路径: ${match[1]}`);
          return match[1] + path.sep;
        }
      }
    }
    console.log('无法找到游戏安装路径');
    return null;
  }

  /**
   * 只保留核心参数并重建基础 URL
   */
  private sanitizeUrl(rawUrl: string): string {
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
   * 从缓存文件 data_2 提取 URL
   */
  private getUrlFromCache(gameType: GameType = 'starrail'): string | null {
    console.log(`从缓存文件 data_2 中提取 URL`);
    const installPath = this.getGameInstallPath(gameType);
    if (!installPath) return null;
    const wc = path.join(installPath, 'webCaches');
    if (!fs.existsSync(wc)) return null;
    const versions = fs.readdirSync(wc)
      .filter((v: string) => /^\d+\.\d+\.\d+\.\d+$/.test(v))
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

  /**
   * 回退：从 Player.log 中用正则匹配 URL
   */
  private getUrlFromLog(gameType: GameType = 'starrail'): string | null {
    console.log(`回退，从从 Player.log 中匹配 URL`);
    const root = this.getLocalLowRoot();
    if (!root) return null;
    const vendors = ['miHoYo', 'Cognosphere'];
    const gamePatterns = {
      starrail: /StarRail|崩坏：星穹铁道/i,
      zenless: /ZenlessZoneZero|绝区零/i,
      genshin: /Genshin Impact|原神/i
    };

    const urlRegex = /https?:\/\/[^\s\r\n]+getGachaLog[^\s\r\n]+auth_appid=webview_gacha[^\s\r\n]+/gi;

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
    return null;
  }

  /**
   * 获取并 sanitize 基础 URL
   */
  private getGachaUrl(url?: string, gameType: GameType = 'starrail'): string {
    const raw = url || this.getUrlFromCache(gameType) || this.getUrlFromLog(gameType);
    if (!raw) {
      // 检测是否在浏览器环境中
      const isBrowser = typeof window !== 'undefined';
      if (isBrowser) {
        throw new Error('在浏览器环境中无法自动提取抽卡记录 URL，请使用 "通过 URL" 模式手动输入');
      } else {
        throw new Error('无法提取抽卡记录 URL，请确保游戏已安装并运行过');
      }
    }
    return this.sanitizeUrl(raw);
  }

  /**
   * 单页抓取 with 重试
   */
  private async fetchGachaPage(
    base: string,
    poolKey: string,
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
    try {
      const resp = await axios.get(url);
      if (resp.data.retcode !== 0) {
        const retcode = resp.data.retcode;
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
      console.log(`成功获取卡池 ${poolKey} 第 ${page} 页`);
      return resp.data.data;
    } catch (err: any) {
      if (retry > 0) {
        await new Promise(r => setTimeout(r, 500));
        return this.fetchGachaPage(base, poolKey, page, size, endId, retry - 1);
      }
      console.error(`获取卡池 ${poolKey} 第 ${page} 页失败: ${err.message}`);
      throw new Error(`卡池 ${poolKey} 抓取失败: ${err.message}`);
    }
  }

  /**
   * 根据 UID 从网络抓取所有记录
   */
  public async fetchGachaRecordsByUid(uid: string, gameType: GameType = 'starrail'): Promise<GachaRecord[]> {
    const base = this.getGachaUrl(undefined, gameType);
    const pools = this.getPoolsByGameType(gameType);

    const allRecords: GachaRecord[] = [];

    for (const p of pools) {
      let page = 1;
      let endId = '0';
      let hasMore = true;

      while (hasMore) {
        const data = await this.fetchGachaPage(base, p.key, page, 20, endId);
        let list = data.list ?? [];
        if (list.length === 0) {
          hasMore = false;
          break;
        }

        // 过滤出属于指定 UID 的记录
        const filteredList = list.filter((item: any) => item.uid === uid);
        if (filteredList.length === 0) {
          hasMore = false;
          break;
        }

        // 转换为 GachaRecord 类型
        const records = filteredList.map((item: any) => ({
          id: item.id,
          time: item.time,
          name: item.name,
          type: item.item_type,
          rarity: parseInt(item.rank_type),
          pity: 0, // 需要计算
          isNew: false, // 需要判断
          isLimited: this.isLimitedPool(p.key, gameType)
        }));

        allRecords.push(...records);

        if (filteredList.length < list.length) {
          hasMore = false;
        } else {
          endId = list[list.length - 1].id;
          page++;
        }
      }
    }

    // 计算垫抽数
    return this.calculatePity(allRecords, gameType);
  }

  /**
   * 根据游戏类型获取卡池配置
   */
  private getPoolsByGameType(gameType: GameType) {
    switch (gameType) {
      case 'zenless':
        return [
          { key: '2002', name: '独家频段' },
          { key: '3002', name: '音擎频段' },
          { key: '1001', name: '常驻频段' },
          { key: '5001', name: '邦布频段' }
        ];
      case 'starrail':
        return [
          { key: '11', name: '角色活动跃迁' },
          { key: '12', name: '光锥活动跃迁' },
          { key: '1', name: '常驻跃迁' },
          { key: '2', name: '新手跃迁' },
        ];
      case 'genshin':
        return [
          { key: '301', name: '角色祈愿' },
          { key: '302', name: '武器祈愿' },
          { key: '200', name: '常驻祈愿' },
          { key: '100', name: '新手祈愿' },
        ];
      default:
        return [];
    }
  }

  /**
   * 判断是否为限定卡池
   */
  private isLimitedPool(poolKey: string, gameType: GameType): boolean {
    switch (gameType) {
      case 'zenless':
        return ['2002', '3002'].includes(poolKey);
      case 'starrail':
        return ['11', '12'].includes(poolKey);
      case 'genshin':
        return ['301', '302'].includes(poolKey);
      default:
        return false;
    }
  }

  /**
   * 计算垫抽数
   */
  private calculatePity(records: GachaRecord[], gameType: GameType): GachaRecord[] {
    // 按时间排序（从旧到新）
    const sortedRecords = [...records].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
    
    const pityMap = new Map<string, number>(); // 卡池类型 -> 当前垫抽数
    const pools = this.getPoolsByGameType(gameType);
    
    // 初始化各卡池的垫抽数
    pools.forEach(pool => pityMap.set(pool.key, 0));
    
    // 计算每个记录的垫抽数
    return sortedRecords.map(record => {
      // 找到记录所属的卡池类型
      let poolKey = '';
      for (const pool of pools) {
        if (this.isLimitedPool(pool.key, gameType) === record.isLimited) {
          poolKey = pool.key;
          break;
        }
      }
      
      if (poolKey) {
        const currentPity = pityMap.get(poolKey) || 0;
        const newPity = currentPity + 1;
        
        // 更新垫抽数
        if (record.rarity === 5) {
          pityMap.set(poolKey, 0);
        } else {
          pityMap.set(poolKey, newPity);
        }
        
        return {
          ...record,
          pity: newPity
        };
      }
      
      return record;
    }).sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()); // 按时间倒序返回
  }

  /**
   * 测试游戏安装目录识别
   */
  public testGameInstallPath(gameType: GameType = 'starrail'): string | null {
    return this.getGameInstallPath(gameType);
  }

  /**
   * 测试抽卡 URL 提取
   */
  public testGetGachaUrl(gameType: GameType = 'starrail'): string | null {
    try {
      return this.getGachaUrl(undefined, gameType);
    } catch (e) {
      console.error('获取抽卡 URL 失败:', e);
      return null;
    }
  }
}

// 导出单例
export const gachaService = new GachaService();
