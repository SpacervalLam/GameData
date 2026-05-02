import Registry from 'winreg';

// 测试注册表访问
async function testRegistry() {
  console.log('Testing registry access...');
  
  // 测试 HKLM 访问
  try {
    const reg = new Registry({ 
      hive: Registry.HKLM, 
      key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' 
    });
    
    console.log('Created HKLM registry object');
    
    // 尝试获取子项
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
    
    // 打印前5个项
    console.log('First 5 subkeys:');
    items.slice(0, 5).forEach(item => {
      console.log('  -', item.key);
    });
    
  } catch (error) {
    console.error('HKLM access failed:', error.message);
  }
  
  // 测试 HKCU 访问
  try {
    const reg = new Registry({ 
      hive: Registry.HKCU, 
      key: '\\Software' 
    });
    
    console.log('\nCreated HKCU registry object');
    
    // 尝试获取子项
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
    
    // 打印前5个项
    console.log('First 5 subkeys:');
    items.slice(0, 5).forEach(item => {
      console.log('  -', item.key);
    });
    
  } catch (error) {
    console.error('HKCU access failed:', error.message);
  }
}

testRegistry().catch(console.error);