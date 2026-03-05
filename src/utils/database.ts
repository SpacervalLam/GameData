import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';

// 数据库路径
let dbPath: string;
if (typeof app !== 'undefined' && app.getPath) {
  // Electron 环境
  const userDataPath = app.getPath('userData');
  dbPath = path.join(userDataPath, 'gamedata.db');
} else {
  // 浏览器环境或其他环境
  dbPath = path.join(process.cwd(), 'gamedata.db');
}

// 创建数据库连接
const db = new Database(dbPath);

// 初始化数据库表
function initDatabase() {
  // 创建玩家数据表
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      game TEXT NOT NULL,
      data TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      ttl INTEGER NOT NULL,
      UNIQUE(uid, game)
    );
  `);

  // 创建抽卡记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS gacha_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      game TEXT NOT NULL,
      record_id TEXT NOT NULL,
      time TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      rarity INTEGER NOT NULL,
      pity INTEGER NOT NULL,
      is_new INTEGER NOT NULL,
      is_limited INTEGER NOT NULL,
      item_id TEXT NOT NULL,
      gacha_type TEXT NOT NULL,
      rank_type TEXT NOT NULL,
      gacha_id TEXT NOT NULL,
      UNIQUE(record_id)
    );
  `);

  // 创建索引
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_players_uid_game ON players(uid, game);
    CREATE INDEX IF NOT EXISTS idx_gacha_records_uid_game ON gacha_records(uid, game);
    CREATE INDEX IF NOT EXISTS idx_gacha_records_time ON gacha_records(time);
  `);
}

// 初始化数据库
initDatabase();

/**
 * 保存玩家数据
 */
export function savePlayerData(uid: string, game: string, data: any): boolean {
  try {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO players (uid, game, data, timestamp, ttl)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    stmt.run(uid, game, JSON.stringify(data), Date.now(), data.ttl || 3600);
    return true;
  } catch (error) {
    console.error('保存玩家数据失败:', error);
    return false;
  }
}

/**
 * 获取玩家数据
 */
export function getPlayerData(uid: string, game: string): any | null {
  try {
    const stmt = db.prepare(`
      SELECT data, timestamp, ttl FROM players WHERE uid = ? AND game = ?
    `);
    
    const result = stmt.get(uid, game);
    if (!result) {
      return null;
    }
    
    const { data, timestamp, ttl } = result;
    const now = Date.now();
    
    // 检查缓存是否过期
    if (now - timestamp > ttl * 1000) {
      // 缓存过期，删除
      const deleteStmt = db.prepare(`
        DELETE FROM players WHERE uid = ? AND game = ?
      `);
      deleteStmt.run(uid, game);
      return null;
    }
    
    return JSON.parse(data);
  } catch (error) {
    console.error('获取玩家数据失败:', error);
    return null;
  }
}

/**
 * 保存抽卡记录
 */
export function saveGachaRecords(uid: string, game: string, records: any[]): boolean {
  try {
    // 开始事务
    db.transaction(() => {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO gacha_records (
          uid, game, record_id, time, name, type, rarity, pity, 
          is_new, is_limited, item_id, gacha_type, rank_type, gacha_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      for (const record of records) {
        stmt.run(
          uid, game, record.id, record.time, record.name, record.type, record.rarity,
          record.pity, record.isNew ? 1 : 0, record.isLimited ? 1 : 0, record.item_id,
          record.gacha_type, record.rank_type, record.gacha_id
        );
      }
    })();
    
    return true;
  } catch (error) {
    console.error('保存抽卡记录失败:', error);
    return false;
  }
}

/**
 * 获取抽卡记录
 */
export function getGachaRecords(uid: string, game: string): any[] {
  try {
    const stmt = db.prepare(`
      SELECT 
        record_id as id, time, name, type, rarity, pity, 
        is_new as isNew, is_limited as isLimited, item_id, 
        gacha_type, rank_type, gacha_id, uid
      FROM gacha_records 
      WHERE uid = ? AND game = ? 
      ORDER BY time ASC
    `);
    
    const records = stmt.all(uid, game);
    
    // 转换 isNew 和 isLimited 为布尔值
    return records.map(record => ({
      ...record,
      isNew: Boolean(record.isNew),
      isLimited: Boolean(record.isLimited)
    }));
  } catch (error) {
    console.error('获取抽卡记录失败:', error);
    return [];
  }
}

/**
 * 获取指定时间范围内的抽卡记录
 */
export function getGachaRecordsByTimeRange(
  uid: string, 
  game: string, 
  startTime: string, 
  endTime: string
): any[] {
  try {
    const stmt = db.prepare(`
      SELECT 
        record_id as id, time, name, type, rarity, pity, 
        is_new as isNew, is_limited as isLimited, item_id, 
        gacha_type, rank_type, gacha_id, uid
      FROM gacha_records 
      WHERE uid = ? AND game = ? AND time >= ? AND time <= ? 
      ORDER BY time ASC
    `);
    
    const records = stmt.all(uid, game, startTime, endTime);
    
    // 转换 isNew 和 isLimited 为布尔值
    return records.map(record => ({
      ...record,
      isNew: Boolean(record.isNew),
      isLimited: Boolean(record.isLimited)
    }));
  } catch (error) {
    console.error('获取抽卡记录失败:', error);
    return [];
  }
}

/**
 * 清理过期的玩家数据
 */
export function clearExpiredPlayerData(): number {
  try {
    const now = Date.now();
    const stmt = db.prepare(`
      DELETE FROM players WHERE timestamp + ttl * 1000 < ?
    `);
    
    const result = stmt.run(now);
    return result.changes;
  } catch (error) {
    console.error('清理过期玩家数据失败:', error);
    return 0;
  }
}

/**
 * 清理指定游戏的所有数据
 */
export function clearGameData(game: string): number {
  try {
    const stmt1 = db.prepare(`DELETE FROM players WHERE game = ?`);
    const stmt2 = db.prepare(`DELETE FROM gacha_records WHERE game = ?`);
    
    const result1 = stmt1.run(game);
    const result2 = stmt2.run(game);
    
    return result1.changes + result2.changes;
  } catch (error) {
    console.error('清理游戏数据失败:', error);
    return 0;
  }
}

/**
 * 清理所有数据
 */
export function clearAllData(): number {
  try {
    const stmt1 = db.prepare(`DELETE FROM players`);
    const stmt2 = db.prepare(`DELETE FROM gacha_records`);
    
    const result1 = stmt1.run();
    const result2 = stmt2.run();
    
    return result1.changes + result2.changes;
  } catch (error) {
    console.error('清理所有数据失败:', error);
    return 0;
  }
}

/**
 * 获取数据库状态
 */
export function getDatabaseStatus(): {
  playerCount: number;
  gachaRecordCount: number;
  gameStats: Record<string, { players: number; records: number }>;
} {
  try {
    // 获取玩家数量
    const playerCountStmt = db.prepare(`SELECT COUNT(*) as count FROM players`);
    const playerCount = playerCountStmt.get().count;
    
    // 获取抽卡记录数量
    const gachaCountStmt = db.prepare(`SELECT COUNT(*) as count FROM gacha_records`);
    const gachaRecordCount = gachaCountStmt.get().count;
    
    // 获取每个游戏的统计
    const gameStatsStmt = db.prepare(`
      SELECT game, COUNT(DISTINCT uid) as players, COUNT(*) as records
      FROM gacha_records
      GROUP BY game
    `);
    const gameStatsResult = gameStatsStmt.all();
    
    const gameStats: Record<string, { players: number; records: number }> = {};
    gameStatsResult.forEach(row => {
      gameStats[row.game] = {
        players: row.players,
        records: row.records
      };
    });
    
    return {
      playerCount,
      gachaRecordCount,
      gameStats
    };
  } catch (error) {
    console.error('获取数据库状态失败:', error);
    return {
      playerCount: 0,
      gachaRecordCount: 0,
      gameStats: {}
    };
  }
}

// 导出数据库实例（用于特殊操作）
export { db };
