import Registry from 'winreg';
import path from 'path';
import fs from 'fs';

// 详细测试注册表扫描逻辑
async function testRegistryDetail() {
  console.log('Testing registry scan detail...');
  
  // 模拟 checkPathExists 函数
  const checkPathExists = async (path) => {
    try {
      if (!path || path === '.' || path === './' || path === '.\\') {
        return false;
      }
      await fs.promises.access(path, fs.constants.F_OK);
      return true;
    } catch (err) {
      console.log(`Path not accessible: ${path}`, err ? err.message : 'Unknown error');
      return false;
    }
  };
  
  // 测试的游戏规则
  const GAME_RULES = [
    {
      id: 'genshin',
      name: '原神',
      registryKeywords: ['原神', 'Genshin Impact', 'GenshinImpact'],
      exeNames: ['YuanShen.exe', 'GenshinImpact.exe'],
      possibleSubDirs: ['', 'Genshin Impact Game', 'Game']
    },
    {
      id: 'wuthering',
      name: '鸣潮',
      registryKeywords: ['鸣潮', 'Wuthering Waves', 'WutheringWaves'],
      exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'],
      possibleSubDirs: ['', 'Wuthering Waves Game', 'Game', 'Client/Binaries/Win64']
    }
  ];
  
  const uninstallKeys = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' },
    { hive: Registry.HKLM, key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' }
  ];
  
  for (const regConfig of uninstallKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\n=== Checking ${regConfig.hive}\${regConfig.key} ===`);
      
      const items = await new Promise((resolve, reject) => {
        reg.keys((err, result) => {
          if (err) {
            console.error('Error getting keys:', err.message);
            resolve([]);
          } else {
            resolve(result);
          }
        });
      });
      
      // 遍历所有项
      for (const item of items) {
        // 获取子项的值
        const itemValues = await new Promise((resolve) => {
          item.values((err, values) => err ? resolve([]) : resolve(values));
        });

        // 转为键值对方便读取
        const valueMap = Object.fromEntries(
          itemValues.map(v => [v.name.toLowerCase(), String(v.value)])
        );

        // 扩展匹配的 value 字段
        const matchFields = ['displayname', 'productname', 'appname', 'name'];
        const displayValues = matchFields.map(field => valueMap[field] || '').filter(Boolean);
        
        if (displayValues.length === 0) continue;
        
        // 匹配游戏规则 - 支持多种大小写形式的路径字段
        let installLocation = valueMap.installlocation || valueMap.instpath || valueMap.installpath || valueMap.path || '';
        
        // 尝试从 UninstallString 提取安装路径
        if (!installLocation && valueMap.uninstallstring) {
          const uninstallPath = valueMap.uninstallstring;
          // 从卸载路径中提取安装目录
          if (uninstallPath.includes('uninstall.exe')) {
            installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninstall.exe')).trim();
          } else if (uninstallPath.includes('uninst.exe')) {
            installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninst.exe')).trim();
          }
          // 移除引号
          installLocation = installLocation.replace(/^["']|['"]$/g, '');
        }
        
        // 移除路径末尾的斜杠
        installLocation = installLocation.replace(/[\\/]$/, '');
        
        // 标准化路径
        const normalizedInstallLoc = path.normalize(installLocation);
        
        console.log(`\nEntry: ${item.key}`);
        console.log(`Display values: ${displayValues.join(', ')}`);
        console.log(`Install location: ${installLocation}`);
        console.log(`Normalized: ${normalizedInstallLoc}`);
        
        // 检查路径是否存在
        if (normalizedInstallLoc) {
          const exists = await checkPathExists(normalizedInstallLoc);
          console.log(`Path exists: ${exists}`);
          
          if (exists) {
            // 尝试匹配游戏
            for (const game of GAME_RULES) {
              const isMatch = game.registryKeywords.some(keyword =>
                displayValues.some(val => val.includes(keyword))
              );
              
              if (isMatch) {
                console.log(`Matched game: ${game.name}`);
                
                // 探测可执行文件
                let foundExe = null;
                for (const subDir of game.possibleSubDirs) {
                  for (const exeName of game.exeNames) {
                    const checkPath = path.join(normalizedInstallLoc, subDir, exeName);
                    const exeExists = await checkPathExists(checkPath);
                    console.log(`  Checking ${checkPath}: ${exeExists}`);
                    if (exeExists) {
                      foundExe = checkPath;
                      break;
                    }
                  }
                  if (foundExe) break;
                }
                
                if (foundExe) {
                  console.log(`  Found exe: ${foundExe}`);
                }
              }
            }
          }
        }
      }
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
}

testRegistryDetail().catch(console.error);