import GameScannerService from './src/services/GameScannerService.js';

async function testGameScanner() {
  console.log('Testing GameScannerService...');
  
  // 测试注册表扫描
  console.log('\n=== Testing registry scan ===');
  const registryGames = await GameScannerService.scanRegistry();
  console.log('Registry games found:', registryGames.length);
  registryGames.forEach(game => {
    console.log('  -', game.name, 'at', game.gameExe || game.launcherExe);
  });
  
  // 测试完整扫描
  console.log('\n=== Testing full scan ===');
  const allGames = await GameScannerService.scanAllGames();
  console.log('Total games found:', allGames.length);
  allGames.forEach(game => {
    console.log('  -', game.name, 'from', game.source, 'at', game.gameExe || game.launcherExe);
  });
}

testGameScanner().catch(console.error);