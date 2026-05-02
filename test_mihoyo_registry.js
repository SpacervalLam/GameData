import Registry from 'winreg';

// 详细测试米哈游注册表项
async function testMihoyoRegistry() {
  console.log('Testing miHoYo registry entries...');
  
  const mihoyoKeys = [
    { hive: Registry.HKCU, key: '\\Software\\miHoYo' }
  ];
  
  for (const regConfig of mihoyoKeys) {
    try {
      const reg = new Registry(regConfig);
      console.log(`\nChecking ${regConfig.hive}\${regConfig.key}...`);
      
      const items = await new Promise((resolve, reject) => {
        reg.keys((err, result) => {
          if (err) {
            console.error('Error getting keys:', err.message);
            reject(err);
          } else {
            console.log('Found', result.length, 'subkeys');
            resolve(result);
          }
        });
      });
      
      for (const item of items) {
        console.log('\nSubkey:', item.key);
        
        // 获取子项的值
        const values = await new Promise((resolve) => {
          item.values((err, result) => {
            if (err) {
              console.error('Error getting values:', err.message);
              resolve([]);
            } else {
              console.log('Found', result.length, 'values:');
              result.forEach(value => {
                console.log('  -', value.name, ':', value.value);
              });
              resolve(result);
            }
          });
        });
        
        // 检查是否有路径相关的值
        const pathValues = values.filter(v => 
          ['installlocation', 'instpath', 'path', 'directory'].includes(v.name.toLowerCase())
        );
        if (pathValues.length > 0) {
          console.log('\nPath-related values found:');
          pathValues.forEach(v => {
            console.log('  -', v.name, ':', v.value);
          });
        } else {
          console.log('\nNo path-related values found');
        }
      }
      
    } catch (error) {
      console.error('Error accessing', regConfig.key, ':', error.message);
    }
  }
}

testMihoyoRegistry().catch(console.error);