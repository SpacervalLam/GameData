import Registry from 'winreg';
import path from 'path';
import fs from 'fs';

// 简化的游戏注册表测试
async function testGameRegistrySimple() {
  console.log('Testing game registry entries...');
  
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
  
  // 直接测试已知的游戏注册表项
  const gameRegistryEntries = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Genshin Impact' },
    { hive: Registry.HKLM, key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\KRInstall Wuthering Waves' }
  ];
  
  for (const regConfig of gameRegistryEntries) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\n=== Checking ${regConfig.hive}\${regConfig.key} ===`);
      
      // 获取值
      const itemValues = await new Promise((resolve) => {
        reg.values((err, values) => err ? resolve([]) : resolve(values));
      });

      // 转为键值对方便读取
      const valueMap = Object.fromEntries(
        itemValues.map(v => [v.name.toLowerCase(), String(v.value)])
      );

      // 打印所有值
      console.log('Values:');
      itemValues.forEach(value => {
        console.log(`  - ${value.name}: ${value.value}`);
      });

      // 扩展匹配的 value 字段
      const matchFields = ['displayname', 'productname', 'appname', 'name'];
      const displayValues = matchFields.map(field => valueMap[field] || '').filter(Boolean);
      
      console.log(`\nDisplay values: ${displayValues.join(', ')}`);
      
      // 匹配游戏规则 - 支持多种大小写形式的路径字段
      let installLocation = valueMap.installlocation || valueMap.instpath || valueMap.installpath || valueMap.path || '';
      
      console.log(`Install location from fields: ${installLocation}`);
      
      // 尝试从 UninstallString 提取安装路径
      if (!installLocation && valueMap.uninstallstring) {
        const uninstallPath = valueMap.uninstallstring;
        console.log(`UninstallString: ${uninstallPath}`);
        // 从卸载路径中提取安装目录
        if (uninstallPath.includes('uninstall.exe')) {
          installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninstall.exe')).trim();
        } else if (uninstallPath.includes('uninst.exe')) {
          installLocation = uninstallPath.substring(0, uninstallPath.lastIndexOf('uninst.exe')).trim();
        }
        // 移除引号
        installLocation = installLocation.replace(/^["']|['"]$/g, '');
        console.log(`Install location from UninstallString: ${installLocation}`);
      }
      
      // 移除路径末尾的斜杠
      installLocation = installLocation.replace(/[\\/]$/, '');
      
      // 标准化路径
      const normalizedInstallLoc = path.normalize(installLocation);
      
      console.log(`Normalized install location: ${normalizedInstallLoc}`);
      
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
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
}

testGameRegistrySimple().catch(console.error);