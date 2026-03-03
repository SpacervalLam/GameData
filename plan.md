我需要从 gacha.service.ts 文件中提取所有与从用户目录找到游戏安装目录、从游戏安装目录找到游戏日志文件、从游戏日志文件找到抽卡记录 URL 相关的代码段。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
以下是从用户目录中找到游戏安装目录，然后从游戏安装目录中找到游戏日志文件，再从游戏日志文件中找到抽卡记录 URL 的完整代码段：

### 1. 从用户目录中找到 LocalLow 或等效日志根目录
```typescript
/** 根据平台返回 LocalLow 或等效日志根目录 */
private getLocalLowRoot(): string | null {
  const home = os.homedir();
  if (process.platform === 'win32') {
    return path.join(home, 'AppData', 'LocalLow');
  } else if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Logs');
  }
  return null;
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 2. 从 Player.log 中找到游戏安装目录
```typescript
/**
 * 从 Player.log 中用正则匹配出实际游戏安装目录
 */
private getGameInstallPath(gameType: 'starrail' | 'zenless' = 'starrail'): string | null {
  console.log(`从 Player.log 中查找 ${gameType} 安装目录`);
  const root = this.getLocalLowRoot();
  if (!root) return null;

  const vendors = ['miHoYo', 'Cognosphere'];
  const gamePatterns = {
    starrail: /StarRail|崩坏：星穹铁道/i,
    zenless: /ZenlessZoneZero|绝区零/i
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
      const regex = gameType === 'starrail'
        ? /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?StarRail_Data)[\\/]/i
        : /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)(?:[\\/][^\\/\r\n]*)?/i;

      const match = content.match(regex);
      if (match && match[1]) {
        console.log(`找到游戏安装路径: ${match[1]}`);
        return match[1] + path.sep;
      }
    }
  }
  console.log('无法找到游戏安装路径');
  return null;
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 3. 从游戏安装目录中的缓存文件提取 URL
```typescript
/** 从缓存文件 data_2 提取 URL */
private getUrlFromCache(gameType: 'starrail' | 'zenless' = 'starrail'): string | null {
  console.log(`从缓存文件 data_2 中提取 URL`);
  const installPath = this.getGameInstallPath(gameType);
  if (!installPath) return null;
  const wc = path.join(installPath, 'webCaches');
  if (!fs.existsSync(wc)) return null;
  const versions = fs.readdirSync(wc)
    .filter(v => /^\d+\.\d+\.\d+\.\d+$/.test(v))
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
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 4. 从游戏日志文件中匹配 URL（回退方案）
```typescript
/** 回退：从 Player.log 中用正则匹配 URL */
private getUrlFromLog(
  gameType: 'starrail' | 'zenless' = 'starrail'
): string | null {
  console.log(`回退，从从 Player.log 中匹配 URL`);
  const root = this.getLocalLowRoot();
  if (!root) return null;
  const vendors = ['miHoYo', 'Cognosphere'];
  const gamePatterns = {
    starrail: /StarRail|崩坏：星穹铁道/i,
    zenless: /ZenlessZoneZero|绝区零/i,
  };

  const zenlessUrlRegex =
    /https?:\/\/[^\s\r\n]+getGachaLog[^\s\r\n]+auth_appid=webview_gacha[^\s\r\n]+/gi;

  const starrailUrlRegex =
    /https?:\/\/[^\s\r\n]+getGachaLog[^\s\r\n]+auth_appid=webview_gacha[^\s\r\n]+/gi;

  for (const vendor of vendors) {
    const vendorDir = path.join(root, vendor);
    if (!fs.existsSync(vendorDir)) continue;
    for (const sub of fs.readdirSync(vendorDir)) {
      if (!gamePatterns[gameType].test(sub)) continue;
      const logFile = path.join(vendorDir, sub, 'Player.log');
      if (!fs.existsSync(logFile)) continue;
      const txt = fs.readFileSync(logFile, 'utf-8');

      const regex = gameType === 'zenless' ? zenlessUrlRegex : starrailUrlRegex;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(txt))) {
        // 找到 URL
        return match[1];
      }
    }
  }
  return null;
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 5. 获取并清理基础 URL
```typescript
/** 获取并 sanitize 基础 URL */
private getGachaUrl(url?: string, gameType: 'starrail' | 'zenless' = 'starrail'): string {
  const raw = url || this.getUrlFromCache(gameType) || this.getUrlFromLog(gameType);
  if (!raw) {
    throw new BadRequestException('无法提取抽卡记录 URL');
  }
  return this.sanitizeUrl(raw);
}

/** 只保留核心参数并重建基础 URL */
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
    throw new BadRequestException('Invalid URL format or unsupported game_biz');
  }
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 主要流程
1. **获取 LocalLow 目录**：通过 `getLocalLowRoot()` 方法根据不同平台获取对应的日志根目录
2. **查找游戏安装目录**：通过 `getGameInstallPath()` 方法遍历 miHoYo 和 Cognosphere 文件夹，从 Player.log 中匹配游戏安装路径
3. **提取抽卡记录 URL**：
   - 优先通过 `getUrlFromCache()` 方法从游戏安装目录中的缓存文件 data_2 提取 URL
   - 如果缓存中没有，则通过 `getUrlFromLog()` 方法从 Player.log 中匹配 URL
4. **清理 URL**：通过 `sanitizeUrl()` 方法只保留核心参数并重建基础 URL

这些代码实现了从本地系统自动查找游戏安装目录并提取抽卡记录 URL 的功能，用户无需手动输入 URL 即可同步抽卡记录。


我需要查看 gacha.service.ts 文件中负责向 API 请求抽卡记录数据的代码，特别是 fetchGachaPage 方法及其调用逻辑。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
我需要查看调用 fetchGachaPage 方法的代码，特别是 fetchAndStoreLogsByUrl 和 fetchAndStoreLogs 方法，这些方法应该是使用抽卡记录 URL 向 API 请求数据的主要逻辑。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
我需要查看 fetchAndStoreLogs 方法，它应该是根据 UID 抓取抽卡记录的方法，也会使用抽卡记录 URL 向 API 请求数据。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
以下是用抽卡记录 URL 向 API 请求抽卡记录数据的代码：

### 1. 核心请求方法：fetchGachaPage
```typescript
/** 单页抓取 with 重试 
 * @param base 基础 URL
 * @param poolKey 抽卡池类型
 * @param poolName 抽卡池名称
 * @param page 页码
 * @param size 每页大小
 * @param endId 结束 ID
 * @param retry 重试次数
 * @returns {Promise<{list: any[], uid: string, region: string, region_time_zone: string}>} 抽卡记录列表: {list: any[], uid: string, region: string, region_time_zone: string}
*/
private async fetchGachaPage(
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
  try {
    const resp = await firstValueFrom(this.httpService.get(url));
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
    console.log(`成功获取 ${poolName} 第 ${page} 页`);
    return resp.data.data;
  } catch (err: any) {
    if (retry > 0) {
      await new Promise(r => setTimeout(r, 500));
      return this.fetchGachaPage(base, poolKey, poolName, page, size, endId, retry - 1);
    }
    console.error(`获取 ${poolName} 第 ${page} 页失败: ${err.message}`);
    throw new BadRequestException(`卡池 ${poolName} 抓取失败: ${err.message}`);
  }
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 2. 根据 URL 抓取抽卡记录：fetchAndStoreLogsByUrl
```typescript
/**
 * 根据 URL 从网络抓取指定记录、存库去重
 */
public async fetchAndStoreLogsByUrl(url: string, gameType: 'starrail' | 'zenless' = 'starrail'): Promise<string> {
  let base: string;
  try {
    base = this.getGachaUrl(url, gameType);
  } catch (err) {
    throw new BadRequestException('你不是在乱填吧？');
  }

  const pools = gameType === 'zenless' ? [
    { key: '2002', name: '独家频段' },
    { key: '3002', name: '音擎频段' },
    { key: '1001', name: '常驻频段' },
    { key: '5001', name: '邦布频段' }
  ] : [
    { key: '11', name: '角色活动跃迁' },
    { key: '12', name: '光锥活动跃迁' },
    { key: '1', name: '常驻跃迁' },
    { key: '2', name: '新手跃迁' },
  ];

  const toInsert: GachaLog[] = [];
  let uid: string | null = null;

  for (const p of pools) {
    let page = 1;
    let endId = '0';
    let hasMore = true;

    while (hasMore) {
      let fetchResult: any;
      try {
        fetchResult = await this.fetchGachaPage(
          base, p.key, p.name, page, 20, endId
        );
      } catch (err) {
        console.error(`获取 ${p.name} 第 ${page} 页记录失败:`, err);
        break;
      }

      // 安全提取 list
      let list: GachaLog[] = fetchResult.list || [];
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

      // 拿到该 UID 在数据库已有的最新时间
      const maxTime = await this.getLatestTimestamp(uid, p.key);

      const newItems: GachaLog[] = [];
      for (const item of list) {
        if (maxTime && item.time <= maxTime) {
          hasMore = false;
          break;
        }
        newItems.push(item);
      }

      if (newItems.length === 0) break;

      // 累积待插入数据
      for (const item of newItems) {
        toInsert.push({
          id: item.id,
          uid: item.uid,
          gacha_type: item.gacha_type,
          name: item.name,
          rank_type: item.rank_type,
          time: item.time,
          item_id: item.item_id,
        });
      }

      if (newItems.length < list.length) {
        hasMore = false;
      } else {
        endId = list[list.length - 1].id;
        page++;
      }
    }
  }

  if (!uid) {
    throw new BadRequestException('无法从记录中提取用户ID');
  }

  try {
    if (toInsert.length) {
      await this.logRepo
        .createQueryBuilder()
        .insert()
        .values(toInsert)
        .orIgnore()
        .execute();
    }
    return uid;
  } catch (err) {
    console.error('保存抽卡记录失败:', err);
    throw new InternalServerErrorException('保存抽卡记录失败');
  }
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 3. 根据 UID 抓取抽卡记录：fetchAndStoreLogs
```typescript
/**
 * 根据 UID 从网络抓取所有记录、存库去重
 */
public async fetchAndStoreLogs(uid: string, gameType: 'starrail' | 'zenless' = 'starrail'): Promise<void> {
  const base = this.getGachaUrl(undefined, gameType);
  const pools = gameType === 'zenless' ? [
    { key: '2002', name: '独家频段' },
    { key: '3002', name: '音擎频段' },
    { key: '1001', name: '常驻频段' },
    { key: '5001', name: '邦布频段' }
  ] : [
    { key: '11', name: '角色活动跃迁' },
    { key: '12', name: '光锥活动跃迁' },
    { key: '1', name: '常驻跃迁' },
    { key: '2', name: '新手跃迁' },
  ];

  const toInsert: GachaLog[] = [];

  for (const p of pools) {
    const maxTime = await this.getLatestTimestamp(uid, p.key);
    console.log(`获取 ${p.name} 记录, 开始时间: ${maxTime || '无限制'}`);
    let page = 1;
    let endId = '0';
    let hasMore = true;

    while (hasMore) {
      const data = await this.fetchGachaPage(base, p.key, p.name, page, 20, endId);
      let list = data.list ?? [];
      if (list.length === 0) {
        hasMore = false;
        break;
      }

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

      let newItems = [];
      for (const item of list) {
        if (item.uid !== uid) {
          console.error(`跳过不属于用户 ${uid} 的记录：${item.id}`);
          continue;
        }

        if (maxTime && item.time <= maxTime) {
          hasMore = false;
          break;
        }
        newItems.push(item);
      }

      if (newItems.length === 0) {
        hasMore = false;
        break;
      }

      newItems.forEach(item => {
        toInsert.push(this.logRepo.create({
          id: item.id,
          uid: item.uid,
          gacha_type: p.key,
          name: item.name,
          rank_type: item.rank_type,
          time: item.time,
          item_id: item.item_id
        }));
      });

      if (newItems.length < list.length) {
        hasMore = false;
      } else {
        endId = list[list.length - 1].id;
        page++;
      }
    }
  }

  try {
    if (toInsert.length > 0) {
      await this.logRepo
        .createQueryBuilder()
        .insert()
        .values(toInsert)
        .orIgnore()
        .execute();
      console.log(`成功插入 ${toInsert.length} 条新记录`);
    }
  } catch (err) {
    console.error('保存抽卡记录失败:', err);
    throw new InternalServerErrorException('保存抽卡记录失败');
  }
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 主要流程
1. **构建请求 URL**：`fetchGachaPage` 方法根据基础 URL 和参数构建完整的请求 URL
2. **发送 HTTP 请求**：使用 `httpService.get()` 向 API 发送请求获取抽卡记录
3. **处理响应**：检查响应状态码，处理错误情况
4. **重试机制**：如果请求失败，会自动重试（最多 3 次）
5. **分页获取**：`fetchAndStoreLogsByUrl` 和 `fetchAndStoreLogs` 方法会分页获取所有抽卡记录
6. **去重存储**：将新的抽卡记录存储到数据库，避免重复

这些代码实现了从抽卡记录 URL 向 API 请求数据并存储到数据库的功能，支持星穹铁道和绝区零两款游戏。


我需要查看 gacha-log.entity.ts 文件，了解抽卡记录的数据结构定义，然后查看相关的解析映射代码。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\entities\gacha-log.entity.ts
          
我需要查看 gacha.service.ts 文件中对 API 返回的 JSON 数据的解析映射代码，特别是 fetchAndStoreLogsByUrl 和 fetchAndStoreLogs 方法中处理返回数据的部分。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
让我查看 fetchAndStoreLogs 方法中对 API 返回数据的处理部分，看看是否有更多的解析映射代码。
        
            
toolName: view_files
            
status: success
          
            
filePath: g:\Code\My-starRail\server\src\gacha\gacha.service.ts
          
以下是对 API 返回的抽卡记录结果的 JSON 数据的解析映射代码：

### 1. 数据结构定义
```typescript
import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity()
@Index(['uid', 'id'], { unique: true })
export class GachaLog {
  @PrimaryColumn()
  id!: string;        // 抽卡记录的唯一 ID

  @Column()
  uid!: string;       // 用户 ID

  @Column()
  gacha_type!: string;

  @Column()
  name!: string;

  @Column()
  rank_type!: string;

  @Column()
  time!: string;      // 时间戳或 ISO 字符串

  @Column()
  item_id!: string;   // 物品 ID
}
```
<mcfile name="gacha-log.entity.ts" path="g:\Code\My-starRail\server\src\gacha\entities\gacha-log.entity.ts"></mcfile>

### 2. API 响应解析与映射（fetchAndStoreLogsByUrl 方法）
```typescript
// 安全提取 list
let list: GachaLog[] = fetchResult.list || [];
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

// 累积待插入数据
for (const item of newItems) {
  toInsert.push({
    id: item.id,
    uid: item.uid,
    gacha_type: item.gacha_type,
    name: item.name,
    rank_type: item.rank_type,
    time: item.time,
    item_id: item.item_id,
  });
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 3. API 响应解析与映射（fetchAndStoreLogs 方法）
```typescript
let list = data.list ?? [];
if (list.length === 0) {
  hasMore = false;
  break;
}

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

newItems.forEach(item => {
  toInsert.push(this.logRepo.create({
    id: item.id,
    uid: item.uid,
    gacha_type: p.key,
    name: item.name,
    rank_type: item.rank_type,
    time: item.time,
    item_id: item.item_id
  }));
});
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 4. API 响应结构（从 fetchGachaPage 方法推断）
```typescript
// API 响应结构
interface ApiResponse {
  retcode: number;
  data: {
    list: Array<{
      id: string;
      uid: string;
      gacha_type: string;
      name: string;
      rank_type: string | number;
      time: string;
      item_id: string;
    }>;
    uid: string;
    region: string;
    region_time_zone: string;
  };
}
```

### 主要解析映射逻辑
1. **数据提取**：从 API 响应中提取 `list` 字段，该字段包含抽卡记录数组
2. **数据转换**：
   - 对于绝区零游戏，将 rank_type 从 2,3,4 映射到 3,4,5（与星穹铁道保持一致）
   - 对于星穹铁道，直接使用原始数据
3. **数据映射**：
   - 在 `fetchAndStoreLogsByUrl` 中，直接将 API 返回的字段映射到 GachaLog 结构
   - 在 `fetchAndStoreLogs` 中，使用 `this.logRepo.create()` 创建 GachaLog 实体实例
4. **去重处理**：通过比较时间戳，只保留比数据库中最新记录更新的记录
5. **批量存储**：将处理后的数据批量插入到数据库中，使用 `orIgnore()` 避免重复插入

这些代码实现了从 API 返回的 JSON 数据到数据库实体的解析映射，确保抽卡记录能够正确存储和管理。