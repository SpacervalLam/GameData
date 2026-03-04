以下是抽卡记录数据从 API 获取到前端渲染的完整流程：

### 1. 数据结构定义

#### 后端数据库实体
```typescript
// gacha-log.entity.ts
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

#### 前端数据结构
```typescript
// analyzeGacha.ts
export interface GachaAnalysis {
  total: number;                // 总抽卡次数
  fiveStarCount: number;        // 五星数量
  fourStarCount: number;        // 四星数量
  fiveStarDetails: {            // 五星详情
    name: string;
    item_id: string;
    count: number;
    pulls: number[];            // 每次出货的抽数间隔
    lastTime: string;
  }[];
  currentPity: number;          // 当前保底计数
  maxPity: number;              // 最大抽数间隔
  averagePity: number;          // 平均出货抽数
  timeline: {                   // 抽卡时间线
    time: string;
    name: string;
    rank: string;
  }[];
}

export interface GachaLogItem {
  id: string;
  uid: string;
  item_id: string;
  gacha_type: string;
  name: string;
  rank_type: string;
  time: string;  // ISO 字符串
}
```
<mcfile name="analyzeGacha.ts" path="g:\Code\My-starRail\client\src\utils\analyzeGacha.ts"></mcfile>

### 2. 数据获取与存储流程

#### 后端获取 API 数据
```typescript
// fetchGachaPage 方法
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
      // 错误处理...
    }
    return resp.data.data;
  } catch (err: any) {
    // 重试逻辑...
  }
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

#### 后端存储数据到数据库
```typescript
// fetchAndStoreLogsByUrl 方法
public async fetchAndStoreLogsByUrl(url: string, gameType: 'starrail' | 'zenless' = 'starrail'): Promise<string> {
  let base: string;
  try {
    base = this.getGachaUrl(url, gameType);
  } catch (err) {
    throw new BadRequestException('你不是在乱填吧？');
  }

  // 遍历卡池...
  for (const p of pools) {
    // 分页获取数据...
    while (hasMore) {
      const fetchResult = await this.fetchGachaPage(base, p.key, p.name, page, 20, endId);
      let list: GachaLog[] = fetchResult.list || [];
      
      // 处理绝区零数据...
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

      // 提取 UID...
      const fetchedUid = list[0].uid;
      if (!uid) {
        uid = fetchedUid;
      }

      // 去重处理...
      const maxTime = await this.getLatestTimestamp(uid, p.key);
      const newItems: GachaLog[] = [];
      for (const item of list) {
        if (maxTime && item.time <= maxTime) {
          hasMore = false;
          break;
        }
        newItems.push(item);
      }

      // 累积待插入数据...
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
    }
  }

  // 存储到数据库...
  if (toInsert.length) {
    await this.logRepo
      .createQueryBuilder()
      .insert()
      .values(toInsert)
      .orIgnore()
      .execute();
  }
  return uid;
}
```
<mcfile name="gacha.service.ts" path="g:\Code\My-starRail\server\src\gacha\gacha.service.ts"></mcfile>

### 3. 前端获取与分析数据

#### 前端 API 调用
```typescript
// gacha.ts
export async function refreshGachaLogs(uid: string, gameType: 'starrail' | 'zenless' = 'starrail'): Promise<void> {
  console.log('发送请求：gacha/refresh', uid, gameType);
  await API.post('gacha/refresh', { uid, gameType });
}

export async function fetchGachaLogs(uid: string, pool?: string): Promise<Record<string, any[]>> {
  console.log('发送请求：gacha/logs', uid, pool);
  const res = await API.get('gacha/logs', {
    params: { uid, pool },
  });
  const groupedLogs: Record<string, any[]> = res.data.reduce((acc: { [key: string]: any[] }, log: { gacha_type: string }) => {
    const type = log.gacha_type;
    if (!acc[type]) {
      acc[type] = [];
    }
    acc[type].push(log);
    return acc;
  }, {} as Record<string, any[]>);
  return groupedLogs;
}
```
<mcfile name="gacha.ts" path="g:\Code\My-starRail\client\src\api\gacha.ts"></mcfile>

#### 前端数据分析
```typescript
// analyzeGacha.ts
export function analyzeGachaLogs(logsInput: GachaLogItem[]): GachaAnalysis {
  // 1. 按时间升序
  const logs = Array.isArray(logsInput)
    ? [...logsInput].sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    : [];

  const total = logs.length;
  let fiveStarCount = 0;
  let fourStarCount = 0;

  // 2. 用 name 做 key，每个 entry 里带上对应的 item_id
  const fiveStarMap = new Map<
    string,
    { item_id: string; count: number; pulls: number[]; lastTime: string }
  >();

  let sinceLast = 0;
  const pityRecords: number[] = [];

  // 3. 构造时间线
  const timeline = logs.map(log => ({
    time: log.time,
    name: log.name,
    rank: log.rank_type,
  }));

  // 4. 遍历日志
  for (const log of logs) {
    sinceLast++;

    if (log.rank_type === '5') {
      fiveStarCount++;
      pityRecords.push(sinceLast);

      const name = log.name;
      // 如果是第一次见到这个 name，就用当前 log 的 item_id 初始化
      const entry = fiveStarMap.get(name) || {
        item_id: log.item_id,
        count: 0,
        pulls: [],
        lastTime: '',
      };

      entry.count++;
      entry.pulls.push(sinceLast);
      entry.lastTime = log.time;

      fiveStarMap.set(name, entry);
      sinceLast = 0;  // 重置保底
    } else if (log.rank_type === '4') {
      fourStarCount++;
    }
  }

  // 5. 构造 fiveStarDetails，保证 item_id 与 name 一一对应
  const fiveStarDetails = Array.from(fiveStarMap.entries()).map(([name, data]) => ({
    name,
    item_id: data.item_id,
    count: data.count,
    pulls: data.pulls.slice().reverse(),  // 最新到最早
    lastTime: data.lastTime,
  }));

  // 6. 计算 pity 相关指标
  const currentPity = sinceLast;
  const maxPity =
    pityRecords.length > 0 ? Math.max(...pityRecords, currentPity) : currentPity;
  const averagePity =
    pityRecords.length > 0
      ? Math.round(
          (pityRecords.reduce((sum, v) => sum + v, 0) + currentPity) /
            (pityRecords.length + 1)
        )
      : 0;

  return {
    total,
    fiveStarCount,
    fourStarCount,
    fiveStarDetails,
    currentPity,
    maxPity,
    averagePity,
    timeline,
  };
}
```
<mcfile name="analyzeGacha.ts" path="g:\Code\My-starRail\client\src\utils\analyzeGacha.ts"></mcfile>

### 4. 前端渲染显示

#### 前端组件
```vue
<!-- GachaAnalyzer.vue -->
<template>
  <div class="gacha-analyzer">
    <!-- 游戏类型选择器 -->
    <div class="game-type-selector">
      <div class="type-card" :class="{ active: gameType === GameType.StarRail }" @click="gameType = GameType.StarRail">
        <img :src="`${baseUrl}assets/icon/star-rail-icon.png`" alt="Star Rail">
        <span>{{ t('gameTypes.starrail') }}</span>
      </div>
      <div class="type-card" :class="{ active: gameType === GameType.Zenless }" @click="gameType = GameType.Zenless">
        <img :src="`${baseUrl}assets/icon/zenless-icon.png`" alt="Zenless">
        <span>{{ t('gameTypes.zenless') }}</span>
      </div>
    </div>

    <!-- 控制区：UID/URL 切换与输入 -->
    <div class="control-cards-container">
      <!-- UID 和 URL 输入卡 -->
      <!-- 分析按钮 -->
    </div>

    <!-- 全局 Loading 显示 -->
    <div v-if="loading" class="loading-container">
      <img :src="`${baseUrl}assets/gif/loading.gif`" alt="Loading" class="loading-gif">
      <span class="loading-text">{{ t('controls.loading') }}</span>
    </div>

    <div v-else>
      <!-- 全局统计卡片 -->
      <div v-if="hasAnyLogs" class="summary-cards">
        <div class="card summary-item">
          <h3>🏆 {{ t('summary.totalPulls') }}</h3>
          <div class="value">{{ totalPulls }}</div>
        </div>
        <div class="card summary-item">
          <h3>⭐ {{ t('summary.fiveStar') }}</h3>
          <div class="value">{{ totalFiveStar }}</div>
        </div>
        <div class="card summary-item">
          <h3>🔋 {{ t('summary.currentPity') }}</h3>
          <div class="value">{{ maxCurrentPity }}</div>
        </div>
      </div>

      <!-- 卡池标签页 -->
      <div v-if="hasAnyLogs" class="pool-tabs">
        <button v-for="entry in entries" :key="entry.poolId"
          :class="['tab-btn', { active: activeTab === entry.poolId }]" @click="activeTab = entry.poolId">
          {{ t(`gamePools.${gameType}.${entry.poolId}`) }}
        </button>
      </div>

      <!-- 卡池概览 -->
      <template v-for="entry in entries" :key="entry.poolId">
        <div v-if="activeTab === entry.poolId && entry.logs.length" class="pool-section card">
          <h2>{{ t(`gamePools.${gameType}.${entry.poolId}`) }}</h2>
          <p class="overview">
            {{ t('overview', {
              total: entry.analysis.total,
              fiveStar: entry.analysis.fiveStarCount,
              avg: entry.analysis.averagePity
            }) }}
          </p>
        </div>
      </template>

      <!-- 卡池详情 -->
      <template v-for="entry in entries" :key="entry.poolId">
        <div v-if="activeTab === entry.poolId && entry.logs.length" class="pool-detail card">
          <!-- 五星详情 -->
          <div class="five-star-section">
            <div class="five-star-grid">
              <div v-for="item in entry.analysis.fiveStarDetails" :key="item.name" class="five-star-card"
                :class="{ highlight: isNewestFiveStar(item, entry) }">
                <img class="avatar" 
                     :src="gameType === GameType.Zenless && activeTab === '5001'
                           ? 'https://enka.network/ui/zzz/IconInterknotActivityCollaboration01.png'
                           : gameType === GameType.Zenless && activeTab === '3002'
                           ? `https://enka.network${weapons[item.item_id]?.CircleIcon || ''}`
                           : gameType === GameType.Zenless
                           ? `https://enka.network${avatars[item.item_id]?.CircleIcon || ''}`
                           : `${baseUrl}assets/avatars/${item.item_id}.png`" 
                     :alt="item.name" 
                     @error="handleAvatarError" />
                <div class="detail">
                  <div class="name">{{ item.name }}</div>
                  <div class="stats">
                    <span class="badge">
                      {{ t('records', {
                        count: item.count,
                        avg: avgPity(item.pulls)
                      }) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 展开记录列表 -->
          <div class="expandable-section">
            <div class="header" @click="expanded = !expanded">
              <span>{{ t('expand.expandRecords', { count: entry.logs.length }) }}</span>
              <i :class="['icon', expanded ? 'icon-chevron-down' : 'icon-chevron-right']"></i>
            </div>
            <div v-if="expanded" class="content">
              <div class="record-filter">
                <label class="filter-item">
                  <input type="checkbox" v-model="show5StarOnly" /> {{ t('filter.only5') }}
                </label>
                <button class="btn-sm" @click="showCount += 50">{{ t('filter.loadMore') }}</button>
              </div>
              <div class="compact-records">
                <div v-for="log in filteredLogs(entry.logs)" :key="log.id" class="record-item"
                  :class="`rank-${log.rank_type}`">
                  <span class="time">{{ formatTime(log.time) }}</span>
                  <span class="name">{{ log.name }}</span>
                  <span class="rank">★{{ log.rank_type }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
```
<mcfile name="GachaAnalyzer.vue" path="g:\Code\My-starRail\client\src\components\GachaAnalyzer.vue"></mcfile>

### 完整流程总结

1. **数据获取**：
   - 后端从本地游戏安装目录或日志文件中提取抽卡记录 URL
   - 后端使用 URL 向米哈游 API 请求抽卡记录数据
   - 后端处理 API 响应，提取抽卡记录列表

2. **数据存储**：
   - 后端将抽卡记录转换为 GachaLog 实体
   - 后端使用 TypeORM 将数据存储到 SQLite 数据库
   - 存储时使用 `orIgnore()` 避免重复插入

3. **数据分析**：
   - 前端从后端 API 获取抽卡记录数据
   - 前端使用 `analyzeGachaLogs` 函数分析数据，计算各种统计指标
   - 分析结果包括总抽卡次数、五星数量、保底计数等

4. **数据渲染**：
   - 前端使用 Vue 组件渲染分析结果
   - 显示全局统计信息、卡池概览、五星详情等
   - 支持展开查看详细抽卡记录，支持筛选和加载更多

通过这个流程，用户可以方便地查看和分析自己的抽卡记录，了解抽卡统计数据和保底情况。