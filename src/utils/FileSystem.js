import fs from 'fs/promises';
import path from 'path';
import pkg from 'electron';
const { app } = pkg;

class FileSystemUtils {
  /**
   * 异步计算目录大小（非阻塞主线程）
   */
  static async calculateDirectorySizeAsync(dirPath) {
    let totalSize = 0;
    try {
      const files = await fs.readdir(dirPath, { withFileTypes: true });
      const paths = files.map(async file => {
        const filePath = path.join(dirPath, file.name);
        if (file.isDirectory()) {
          return this.calculateDirectorySizeAsync(filePath);
        }
        if (file.isFile()) {
          const { size } = await fs.stat(filePath);
          return size;
        }
        return 0;
      });
      const sizes = await Promise.all(paths);
      totalSize = sizes.reduce((acc, curr) => acc + curr, 0);
    } catch (error) {
      console.warn(`[FS] Error calculating size for ${dirPath}:`, error.message);
    }
    return totalSize;
  }

  /**
   * 格式化文件大小
   */
  static formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * 获取文件图标的 Base64
   */
  static async getFileIconBase64(filePath) {
    try {
      const icon = await app.getFileIcon(filePath);
      return icon.toDataURL();
    } catch (error) {
      console.warn(`[FS] Failed to get icon for ${filePath}:`, error.message);
      return null;
    }
  }

  /**
   * 检查文件是否存在
   */
  static async fileExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 读取文件内容
   */
  static async readFile(filePath, encoding = 'utf-8') {
    try {
      return await fs.readFile(filePath, encoding);
    } catch (error) {
      console.warn(`[FS] Error reading file ${filePath}:`, error.message);
      return null;
    }
  }

  /**
   * 写入文件内容
   */
  static async writeFile(filePath, content, encoding = 'utf-8') {
    try {
      // 确保目录存在
      const dir = path.dirname(filePath);
      await this.ensureDirectoryExists(dir);
      await fs.writeFile(filePath, content, encoding);
      return true;
    } catch (error) {
      console.warn(`[FS] Error writing file ${filePath}:`, error.message);
      return false;
    }
  }

  /**
   * 确保目录存在
   */
  static async ensureDirectoryExists(dirPath) {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      console.warn(`[FS] Error creating directory ${dirPath}:`, error.message);
    }
  }

  /**
   * 列出目录内容
   */
  static async listDirectory(dirPath) {
    try {
      return await fs.readdir(dirPath, { withFileTypes: true });
    } catch (error) {
      console.warn(`[FS] Error listing directory ${dirPath}:`, error.message);
      return [];
    }
  }

  /**
   * 删除文件
   */
  static async deleteFile(filePath) {
    try {
      await fs.unlink(filePath);
      return true;
    } catch (error) {
      console.warn(`[FS] Error deleting file ${filePath}:`, error.message);
      return false;
    }
  }

  /**
   * 获取文件信息
   */
  static async getFileStats(filePath) {
    try {
      return await fs.stat(filePath);
    } catch (error) {
      console.warn(`[FS] Error getting file stats ${filePath}:`, error.message);
      return null;
    }
  }

  /**
   * 复制文件
   */
  static async copyFile(src, dest) {
    try {
      // 确保目标目录存在
      const destDir = path.dirname(dest);
      await this.ensureDirectoryExists(destDir);
      await fs.copyFile(src, dest);
      return true;
    } catch (error) {
      console.warn(`[FS] Error copying file from ${src} to ${dest}:`, error.message);
      return false;
    }
  }

  /**
   * 移动文件
   */
  static async moveFile(src, dest) {
    try {
      // 确保目标目录存在
      const destDir = path.dirname(dest);
      await this.ensureDirectoryExists(destDir);
      await fs.rename(src, dest);
      return true;
    } catch (error) {
      console.warn(`[FS] Error moving file from ${src} to ${dest}:`, error.message);
      return false;
    }
  }
}

export default FileSystemUtils;