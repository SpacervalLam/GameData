import Registry from 'winreg';

// 测试游戏相关注册表
async function testGameRegistry() {
  console.log('Testing game registry entries...');
  
  // 测试米哈游注册表
  const mihoyoKeys = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\miHoYo' },
    { hive: Registry.HKCU, key: '\\Software\\miHoYo' }
  ];
  
  for (const regConfig of mihoyoKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\nChecking ${regConfig.hive}\${regConfig.key}...`);
      
      const items = await new Promise((resolve, reject) => {
        reg.keys((err, result) => {
          if (err) {
            console.error('Error:', err.message);
            resolve([]);
          } else {
            console.log('Found', result.length, 'subkeys');
            resolve(result);
          }
        });
      });
      
      items.forEach(item => {
        console.log('  -', item.key);
      });
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
  
  // 测试 Steam 注册表
  const steamKeys = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\Valve\\Steam' },
    { hive: Registry.HKCU, key: '\\Software\\Valve\\Steam' }
  ];
  
  for (const regConfig of steamKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\nChecking ${regConfig.hive}\${regConfig.key}...`);
      
      const values = await new Promise((resolve, reject) => {
        reg.values((err, result) => {
          if (err) {
            console.error('Error:', err.message);
            resolve([]);
          } else {
            console.log('Found', result.length, 'values');
            resolve(result);
          }
        });
      });
      
      values.forEach(value => {
        console.log('  -', value.name, ':', value.value);
      });
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
  
  // 测试 Uninstall 注册表中的游戏项
  const uninstallKeys = [
    { hive: Registry.HKLM, key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' },
    { hive: Registry.HKLM, key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' }
  ];
  
  for (const regConfig of uninstallKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\nChecking ${regConfig.hive}\${regConfig.key} for game entries...`);
      
      const items = await new Promise((resolve, reject) => {
        reg.keys((err, result) => {
          if (err) {
            console.error('Error:', err.message);
            resolve([]);
          } else {
            resolve(result);
          }
        });
      });
      
      // 搜索游戏相关项
      const gameKeywords = ['Genshin', 'Star Rail', 'Zenless', 'Wuthering', 'Endfield', 'miHoYo'];
      const gameItems = items.filter(item => {
        return gameKeywords.some(keyword => item.key.toLowerCase().includes(keyword.toLowerCase()));
      });
      
      console.log('Found', gameItems.length, 'game-related entries:');
      for (const item of gameItems) {
        console.log('  -', item.key);
        
        // 获取具体值
        const values = await new Promise((resolve) => {
          const itemReg = new Registry({ hive: regConfig.hive, key: item.key });
          itemReg.values((err, result) => {
            if (err) resolve([]);
            else resolve(result);
          });
        });
        
        values.forEach(value => {
          if (['DisplayName', 'InstallLocation', 'UninstallString'].includes(value.name)) {
            console.log('    ', value.name, ':', value.value);
          }
        });
      }
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
}

testGameRegistry().catch(console.error);