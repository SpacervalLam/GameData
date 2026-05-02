import GameScannerService from './src/services/GameScannerService.js';

// 模拟用户点击重新定位按钮的流程
async function testRelocate() {
  console.log('Testing game relocation process...');
  
  try {
    // 模拟用户选择目录（这里使用一个实际存在的游戏目录）
    // 注意：在实际应用中，这会通过 dialog.showOpenDialog 让用户选择
    const testGameType = 'endfield'; // 明日方舟：终末地
    
    console.log(`\n=== Testing relocation for ${testGameType} ===`);
    
    // 调用 openGameDirectoryDialog 方法
    // 注意：在实际应用中，这会打开文件选择对话框
    // 这里我们只是展示流程，实际执行需要用户交互
    console.log('1. User clicks "重新定位" button');
    console.log('2. File selection dialog opens');
    console.log('3. User selects game directory');
    console.log('4. System scans the directory for game files');
    console.log('5. System extracts icon and stores game information');
    
    // 模拟流程完成后的操作
    console.log('\n=== After relocation ===');
    
    // 从缓存加载游戏信息
    const cachedGames = await GameScannerService.loadGamesFromCache();
    console.log(`Loaded ${cachedGames.length} games from cache:`);
    
    cachedGames.forEach(game => {
      console.log(`\nGame: ${game.name}`);
      console.log(`  Install Root: ${game.installRoot}`);
      console.log(`  Game Exe: ${game.gameExe}`);
      console.log(`  Launcher Exe: ${game.launcherExe}`);
      console.log(`  Size: ${game.size}`);
      console.log(`  Icon: ${game.iconBase64 ? 'Available' : 'Not available'}`);
    });
    
    // 测试完整扫描，看看是否能找到重新定位的游戏
    console.log('\n=== Testing full scan ===');
    const allGames = await GameScannerService.scanAllGames();
    console.log(`Found ${allGames.length} games in total:`);
    
    allGames.forEach(game => {
      console.log(`- ${game.name} (${game.source}) at ${game.gameExe || game.launcherExe}`);
    });
    
  } catch (error) {
    console.error('Error during relocation test:', error);
  }
}

testRelocate().catch(console.error);