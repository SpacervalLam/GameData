import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';
import logger from '../utils/Logger.js';
import FileSystemUtils from '../utils/FileSystem.js';

class DatabaseService {
  constructor() {
    this.db = null;
  }

  /**
   * 初始化数据库
   */
  async init() {
    try {
      const dbPath = path.join(app.getPath('userData'), 'gamedata.db');
      logger.info(`Initializing database at: ${dbPath}`);
      
      // 确保数据库目录存在
      const dbDir = path.dirname(dbPath);
      await FileSystemUtils.ensureDirectoryExists(dbDir);
      
      // 打开数据库
      this.db = new Database(dbPath);
      logger.info('Database opened successfully');
      
      // 创建表结构
      await this._createTables();
      logger.info('Database initialized successfully');
      
      return true;
    } catch (error) {
      logger.error('Error initializing database:', error);
      this.db = null;
      return false;
    }
  }

  /**
   * 创建表结构
   */
  async _createTables() {
    try {
      // 创建玩家数据表
      this.db.exec(`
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
      logger.info('Players table created');

      // 创建角色数据表
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS characters (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          uid TEXT NOT NULL,
          game TEXT NOT NULL,
          character_id TEXT NOT NULL,
          data TEXT NOT NULL,
          timestamp INTEGER NOT NULL,
          UNIQUE(uid, game, character_id)
        );
      `);
      logger.info('Characters table created');

      // 创建抽卡记录表
      this.db.exec(`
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
      logger.info('Gacha_records table created');

      // 创建索引
      this.db.exec(`
        CREATE INDEX IF NOT EXISTS idx_players_uid_game ON players(uid, game);
        CREATE INDEX IF NOT EXISTS idx_characters_uid_game ON characters(uid, game);
        CREATE INDEX IF NOT EXISTS idx_characters_character_id ON characters(character_id);
        CREATE INDEX IF NOT EXISTS idx_gacha_records_uid_game ON gacha_records(uid, game);
        CREATE INDEX IF NOT EXISTS idx_gacha_records_time ON gacha_records(time);
      `);
      logger.info('Indexes created');
    } catch (error) {
      logger.error('Error creating tables:', error);
      throw error;
    }
  }

  /**
   * 保存玩家数据
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @param {object} data - 玩家数据
   * @param {number} ttl - 过期时间（秒）
   * @returns {boolean} 是否保存成功
   */
  savePlayerData(uid, game, data, ttl = 86400) {
    if (!this.db) {
      logger.error('Database not initialized');
      return false;
    }

    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const insertStmt = this.db.prepare(`
        INSERT OR REPLACE INTO players (uid, game, data, timestamp, ttl)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertStmt.run(uid, game, JSON.stringify(data), timestamp, ttl);
      logger.info(`Saved player data for ${game} uid: ${uid}`);
      return true;
    } catch (error) {
      logger.error('Error saving player data:', error);
      return false;
    }
  }

  /**
   * 获取玩家数据
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @returns {object|null} 玩家数据
   */
  getPlayerData(uid, game) {
    if (!this.db) {
      logger.error('Database not initialized');
      return null;
    }

    try {
      const selectStmt = this.db.prepare(`
        SELECT * FROM players WHERE uid = ? AND game = ?
      `);
      const row = selectStmt.get(uid, game);
      
      if (row) {
        // 检查是否过期
        const now = Math.floor(Date.now() / 1000);
        if (now - row.timestamp > row.ttl) {
          logger.info(`Player data for ${game} uid: ${uid} is expired`);
          return null;
        }
        return JSON.parse(row.data);
      }
      return null;
    } catch (error) {
      logger.error('Error getting player data:', error);
      return null;
    }
  }

  /**
   * 保存角色数据
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @param {string} characterId - 角色ID
   * @param {object} data - 角色数据
   * @returns {boolean} 是否保存成功
   */
  saveCharacterData(uid, game, characterId, data) {
    if (!this.db) {
      logger.error('Database not initialized');
      return false;
    }

    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const insertStmt = this.db.prepare(`
        INSERT OR REPLACE INTO characters (uid, game, character_id, data, timestamp)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertStmt.run(uid, game, characterId, JSON.stringify(data), timestamp);
      logger.info(`Saved character data for ${game} uid: ${uid}, character: ${characterId}`);
      return true;
    } catch (error) {
      logger.error('Error saving character data:', error);
      return false;
    }
  }

  /**
   * 获取角色数据
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @param {string} characterId - 角色ID
   * @returns {object|null} 角色数据
   */
  getCharacterData(uid, game, characterId) {
    if (!this.db) {
      logger.error('Database not initialized');
      return null;
    }

    try {
      const selectStmt = this.db.prepare(`
        SELECT * FROM characters WHERE uid = ? AND game = ? AND character_id = ?
      `);
      const row = selectStmt.get(uid, game, characterId);
      return row ? JSON.parse(row.data) : null;
    } catch (error) {
      logger.error('Error getting character data:', error);
      return null;
    }
  }

  /**
   * 批量保存抽卡记录
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @param {array} records - 抽卡记录数组
   * @returns {boolean} 是否保存成功
   */
  saveGachaRecords(uid, game, records) {
    if (!this.db) {
      logger.error('Database not initialized');
      return false;
    }

    try {
      const insertStmt = this.db.prepare(`
        INSERT OR IGNORE INTO gacha_records (
          uid, game, record_id, time, name, type, rarity, pity, 
          is_new, is_limited, item_id, gacha_type, rank_type, gacha_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // 使用事务提高性能
      this.db.transaction(() => {
        records.forEach(record => {
          insertStmt.run(
            uid, game, record.record_id, record.time, record.name, record.type, 
            record.rarity, record.pity, record.is_new, record.is_limited, 
            record.item_id, record.gacha_type, record.rank_type, record.gacha_id
          );
        });
      })();

      logger.info(`Saved ${records.length} gacha records for ${game} uid: ${uid}`);
      return true;
    } catch (error) {
      logger.error('Error saving gacha records:', error);
      return false;
    }
  }

  /**
   * 获取抽卡记录
   * @param {string} uid - 玩家ID
   * @param {string} game - 游戏类型
   * @param {number} limit - 限制数量
   * @returns {array} 抽卡记录数组
   */
  getGachaRecords(uid, game, limit = 1000) {
    if (!this.db) {
      logger.error('Database not initialized');
      return [];
    }

    try {
      const selectStmt = this.db.prepare(`
        SELECT * FROM gacha_records 
        WHERE uid = ? AND game = ? 
        ORDER BY time DESC 
        LIMIT ?
      `);
      return selectStmt.all(uid, game, limit);
    } catch (error) {
      logger.error('Error getting gacha records:', error);
      return [];
    }
  }

  /**
   * 清理过期数据
   * @returns {boolean} 是否清理成功
   */
  cleanupExpiredData() {
    if (!this.db) {
      logger.error('Database not initialized');
      return false;
    }

    try {
      const now = Math.floor(Date.now() / 1000);
      const deleteStmt = this.db.prepare(`
        DELETE FROM players WHERE timestamp + ttl < ?
      `);
      const result = deleteStmt.run(now);
      logger.info(`Cleaned up ${result.changes} expired player records`);
      return true;
    } catch (error) {
      logger.error('Error cleaning up expired data:', error);
      return false;
    }
  }

  /**
   * 关闭数据库连接
   */
  close() {
    if (this.db) {
      try {
        this.db.close();
        logger.info('Database closed successfully');
      } catch (error) {
        logger.error('Error closing database:', error);
      }
      this.db = null;
    }
  }
}

// 导出单例实例
export default new DatabaseService();