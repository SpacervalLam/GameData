import fs from 'fs/promises';
import path from 'path';
import pkg from 'electron';
const { app } = pkg;

class Logger {
  constructor() {
    this.logLevel = 'info'; // 默认日志级别
    this.logFile = null;
  }

  /**
   * 初始化日志配置
   * @param {Object} options - 配置选项
   * @param {string} options.level - 日志级别: debug, info, warn, error
   * @param {boolean} options.enableFile - 是否启用文件日志
   */
  init(options = {}) {
    this.logLevel = options.level || 'info';
    
    if (options.enableFile) {
      const logDir = path.join(app.getPath('userData'), 'logs');
      const logFileName = `app_${new Date().toISOString().split('T')[0]}.log`;
      this.logFile = path.join(logDir, logFileName);
      
      // 确保日志目录存在
      fs.mkdir(logDir, { recursive: true }).catch(err => {
        console.error('Failed to create log directory:', err);
      });
    }
  }

  /**
   * 检查日志级别
   * @param {string} level - 日志级别
   * @returns {boolean} 是否应该记录该级别的日志
   */
  _shouldLog(level) {
    const levels = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.logLevel);
  }

  /**
   * 格式化日志消息
   * @param {string} level - 日志级别
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象（可选）
   * @returns {string} 格式化后的日志消息
   */
  _formatMessage(level, message, error = null) {
    const timestamp = new Date().toISOString();
    let formattedMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    
    if (error) {
      formattedMessage += `\nError: ${error.message}`;
      if (error.stack) {
        formattedMessage += `\nStack: ${error.stack}`;
      }
    }
    
    return formattedMessage;
  }

  /**
   * 写入日志到文件
   * @param {string} message - 日志消息
   */
  async _writeToFile(message) {
    if (!this.logFile) return;
    
    try {
      await fs.appendFile(this.logFile, message + '\n');
    } catch (err) {
      console.error('Failed to write to log file:', err);
    }
  }

  /**
   * 调试级别日志
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象（可选）
   */
  debug(message, error = null) {
    if (!this._shouldLog('debug')) return;
    
    const formattedMessage = this._formatMessage('debug', message, error);
    console.log(formattedMessage);
    this._writeToFile(formattedMessage);
  }

  /**
   * 信息级别日志
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象（可选）
   */
  info(message, error = null) {
    if (!this._shouldLog('info')) return;
    
    const formattedMessage = this._formatMessage('info', message, error);
    console.log(formattedMessage);
    this._writeToFile(formattedMessage);
  }

  /**
   * 警告级别日志
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象（可选）
   */
  warn(message, error = null) {
    if (!this._shouldLog('warn')) return;
    
    const formattedMessage = this._formatMessage('warn', message, error);
    console.warn(formattedMessage);
    this._writeToFile(formattedMessage);
  }

  /**
   * 错误级别日志
   * @param {string} message - 日志消息
   * @param {Error} error - 错误对象（可选）
   */
  error(message, error = null) {
    if (!this._shouldLog('error')) return;
    
    const formattedMessage = this._formatMessage('error', message, error);
    console.error(formattedMessage);
    this._writeToFile(formattedMessage);
  }

  /**
   * 清理过期日志文件
   * @param {number} days - 保留天数
   */
  async cleanOldLogs(days = 7) {
    if (!this.logFile) return;
    
    try {
      const logDir = path.dirname(this.logFile);
      const files = await fs.readdir(logDir);
      const now = Date.now();
      const maxAge = days * 24 * 60 * 60 * 1000;
      
      for (const file of files) {
        if (file.startsWith('app_') && file.endsWith('.log')) {
          const filePath = path.join(logDir, file);
          const stat = await fs.stat(filePath);
          if (now - stat.mtime.getTime() > maxAge) {
            await fs.unlink(filePath);
          }
        }
      }
    } catch (err) {
      console.error('Failed to clean old logs:', err);
    }
  }
}

// 导出单例实例
export default new Logger();