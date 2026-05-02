import Registry from 'winreg';

// 测试UninstallString提取逻辑
async function testUninstallString() {
  console.log('Testing UninstallString extraction...');
  
  const uninstallKeys = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' },
    { hive: Registry.HKLM, key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' }
  ];
  
  for (const regConfig of uninstallKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\nChecking ${regConfig.hive}\${regConfig.key}...`);
      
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
      
      // 搜索游戏相关项
      const gameKeywords = ['Genshin', 'Star Rail', 'Zenless', 'Wuthering', 'Endfield'];
      const gameItems = items.filter(item => {
        return gameKeywords.some(keyword => item.key.toLowerCase().includes(keyword.toLowerCase()));
      });
      
      console.log('Found', gameItems.length, 'game-related entries:');
      for (const item of gameItems) {
        console.log('\nEntry:', item.key);
        
        // 获取具体值
        const values = await new Promise((resolve) => {
          const itemReg = new Registry({ hive: regConfig.hive, key: item.key });
          itemReg.values((err, result) => {
            if (err) resolve([]);
            else resolve(result);
          });
        });
        
        // 打印所有值
        values.forEach(value => {
          console.log('  -', value.name, ':', value.value);
        });
        
        // 测试提取逻辑
        const uninstallString = values.find(v => v.name === 'UninstallString')?.value;
        if (uninstallString) {
          console.log('\nTesting extraction:');
          console.log('  Original UninstallString:', uninstallString);
          
          let installLocation = '';
          if (uninstallString.includes('uninstall.exe')) {
            installLocation = uninstallString.substring(0, uninstallString.lastIndexOf('uninstall.exe')).trim();
          } else if (uninstallString.includes('uninst.exe')) {
            installLocation = uninstallString.substring(0, uninstallString.lastIndexOf('uninst.exe')).trim();
          }
          installLocation = installLocation.replace(/^["']|['"]$/g, '');
          
          console.log('  Extracted install location:', installLocation);
          
          // 检查路径是否存在
          const fs = require('fs');
          try {
            const exists = fs.existsSync(installLocation);
            console.log('  Path exists:', exists);
          } catch (err) {
            console.log('  Error checking path:', err.message);
          }
        }
      }
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
}

testUninstallString().catch(console.error);