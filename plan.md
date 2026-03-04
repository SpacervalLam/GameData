这确实是一个非常典型的问题。在开发这种涵盖多款游戏、多区服（国服/国际服）以及不同启动器（独立启动器/HoYoPlay启动器）的工具时，很容易因为路径和文件名的硬编码而导致遗漏。

经过分析，你的代码能找到《崩坏：星穹铁道》但无法定位另外三款游戏，主要有以下 **四个核心原因**：

### 🔍 原因分析

1. **原神 (Genshin Impact)：中外服数据包与程序名被拆分硬编码**
* 
**正则匹配漏洞：** 在 `Player.log` 解析逻辑中，原神的正则硬编码为匹配 `GenshinImpact_Data` 。但国服原神的数据目录实际上是 `YuanShen_Data`，这导致国服玩家直接在第一步正则匹配时就会失败。


* 
**EXE 名称冲突：** 在 `GAME_RULES` 和兜底逻辑中，游戏主程序被写死了只认 `YuanShen.exe` 。这意味着如果用户安装的是国际服 (`GenshinImpact.exe`)，即便目录找对了，也会因为找不到 `YuanShen.exe` 而判定游戏不存在。




2. **绝区零 (Zenless Zone Zero)：HoYoPlay 启动器改变了文件结构**
* 代码在匹配时，强依赖于 `launcher.exe` 的存在以及固定的 `Game` 子目录 。随着米哈游全面迁移至 HoYoPlay 启动器，游戏本体文件夹内可能不再包含 `launcher.exe`，且游戏可执行文件有时直接位于根目录而非 `Game` 文件夹下。代码中严格的拼接逻辑导致绝区零被略过 。




3. **鸣潮 (Wuthering Waves)：完全被遗漏的厂商与空格问题**
* 
**厂商目录不对：** 在解析 `Player.log` 获取路径时，`vendors` 数组只写了 `['miHoYo', 'Cognosphere']` 。鸣潮是库洛游戏 (Kuro Games) 开发的，它的日志根本不在这个目录下。


* 
**程序名包含空格：** `GAME_RULES` 中鸣潮的 exe 被设定为无空格的 `WutheringWaves.exe` ，但绝大多数情况下它的实际程序名是带有空格的 `Wuthering Waves.exe`。




4. **日志兜底查找直接缺失鸣潮**
* 在 `findGamesFromPlayerLog` 方法内的 `gameTypeMap` 中，完全没有配置鸣潮 (`wuthering`) 的兜底映射表 。





---

### 🛠️ 修复方案

我们需要对代码进行重构，将单调的字符串硬编码改为**数组支持**，以兼容多服程序名和多级目录。请用以下代码替换你原文件中的对应部分。

#### 1. 升级游戏规则配置 (替换原 `GAME_RULES`)

找到 `GAME_RULES` ，用以下支持多程序名和多目录的配置替换：

```javascript
// 升级后的游戏匹配规则（支持多主程序名、多层级子目录）
const GAME_RULES = [
  { 
    name: '原神', 
    displayNameKeywords: ['原神', 'Genshin Impact'], 
    exeNames: ['YuanShen.exe', 'GenshinImpact.exe'], 
    gameSubDirs: ['', 'Genshin Impact Game', 'Game'] 
  },
  { 
    name: '崩坏：星穹铁道', 
    displayNameKeywords: ['崩坏：星穹铁道', 'Star Rail', 'Star Rail Game'], 
    exeNames: ['StarRail.exe'], 
    gameSubDirs: ['', 'Game'] 
  },
  { 
    name: '绝区零', 
    displayNameKeywords: ['绝区零', 'Zenless Zone Zero'], 
    exeNames: ['ZenlessZoneZero.exe'], 
    gameSubDirs: ['', 'Game'] 
  },
  { 
    name: '鸣潮', 
    displayNameKeywords: ['鸣潮', 'Wuthering Waves'], 
    exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'], 
    gameSubDirs: ['', 'Wuthering Waves Game', 'Game', 'Client/Binaries/Win64'] 
  },
];

```

#### 2. 修复注册表扫描逻辑 (替换 `findGamesFromRegistry` 核心循环)

将 `findGamesFromRegistry` 里面判断 `isMatch` 之后的拼接逻辑  替换为遍历查找：

```javascript
          if (!isMatch) continue;

          // 动态遍历查找存在的 EXE
          let foundExe = null;
          for (const subDir of game.gameSubDirs) {
            for (const exeName of game.exeNames) {
              const checkPath = path.join(installLocation, subDir, exeName);
              if (fs.existsSync(checkPath)) {
                foundExe = checkPath;
                break;
              }
            }
            if (foundExe) break;
          }

          const launcherPath = path.join(installLocation, 'launcher.exe');
          const hasLauncher = fs.existsSync(launcherPath);

          // 只要找到可执行文件，或者存在旧版启动器，就认为游戏存在
          if (foundExe || hasLauncher) {
            foundGames.push({
              name: game.name,
              installRoot: installLocation,
              launcherExe: hasLauncher ? launcherPath : null,
              gameExe: foundExe, // 如果没找到 exe 但有 launcher，这里会是 null，后续启动兜底
            });
          }

```

#### 3. 修复默认路径扫描 (精简并修复 `findGamesFromDefaultPath`)

将里面生成 `possibleExePaths` 的那一长串特殊路径  删掉，用更优雅的双重循环替换：

```javascript
            // 改进：根据规则动态生成所有可能的 exe 路径
            const possibleExePaths = [];
            for (const subDir of game.gameSubDirs) {
              for (const exeName of game.exeNames) {
                possibleExePaths.push(path.join(root, subDir, exeName));
              }
            }

```

并且在 `commonDirs` 数组中加上库洛游戏 ：

```javascript
const commonDirs = ['Program Files', 'Program Files (x86)', 'Games', 'Game', 'miHoYo', 'Kuro Games', 'Genshin Impact', 'Star Rail', 'Zenless Zone Zero', 'Wuthering Waves', ''];

```

#### 4. 修复日志提取正则与厂商 (替换 `getGameInstallPathFromLog`)

增加对 Kuro Games 的支持，并修复原神的正则 ：

```javascript
// 从 Player.log 中查找游戏安装目录
function getGameInstallPathFromLog(gameType) {
  const root = getLocalLowRoot();
  if (!root) return null;

  // 加入 Kuro Games 支持鸣潮
  const vendors = ['miHoYo', 'Cognosphere', 'Kuro Games'];
  const gamePatterns = {
    starrail: /StarRail|崩坏：星穹铁道/i,
    zenless: /ZenlessZoneZero|绝区零/i,
    genshin: /Genshin Impact|原神/i,
    wuthering: /Wuthering Waves|鸣潮/i
  };

  for (const vendor of vendors) {
    const vendorDir = path.join(root, vendor);
    if (!fs.existsSync(vendorDir)) continue;

    for (const sub of fs.readdirSync(vendorDir)) {
      if (!gamePatterns[gameType].test(sub)) continue;
      const logFile = path.join(vendorDir, sub, 'Player.log');
      if (!fs.existsSync(logFile)) continue;

      const content = fs.readFileSync(logFile, 'utf-8');
      let regex;
      switch (gameType) {
        case 'starrail':
          regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?StarRail_Data)[\\/]/i;
          break;
        case 'zenless':
          regex = /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)/i;
          break;
        case 'genshin':
          // 修复：同时兼容国服 YuanShen_Data 和国际服 GenshinImpact_Data
          regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?(?:GenshinImpact_Data|YuanShen_Data))[\\/]/i;
          break;
        case 'wuthering':
          regex = /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?Wuthering Waves_Data)[\\/]/i;
          break;
        default:
          return null;
      }

      const match = content.match(regex);
      if (match && match[1]) {
        console.log(`Main process: Found game install path from log: ${match[1]}`);
        return match[1] + path.sep;
      }
    }
  }
  return null;
}

```

#### 5. 完善兜底映射表 (替换 `findGamesFromPlayerLog`)

将 `gameTypeMap` 中的 `exeName` 改为 `exeNames` 数组，并加入鸣潮 ：

```javascript
// 从 Player.log 降级查找游戏
function findGamesFromPlayerLog() {
  const foundGames = [];
  
  const gameTypeMap = {
    'starrail': { name: '崩坏：星穹铁道', exeNames: ['StarRail.exe'] },
    'genshin': { name: '原神', exeNames: ['YuanShen.exe', 'GenshinImpact.exe'] },
    'zenless': { name: '绝区零', exeNames: ['ZenlessZoneZero.exe'] },
    'wuthering': { name: '鸣潮', exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'] }
  };
  
  for (const [gameType, gameInfo] of Object.entries(gameTypeMap)) {
    const installPath = getGameInstallPathFromLog(gameType);
    if (installPath) {
      // 遍历所有可能的 exe 名称
      let exePath = null;
      for (const exeName of gameInfo.exeNames) {
        const checkPath = path.join(installPath, '..', exeName);
        if (fs.existsSync(checkPath)) {
          exePath = checkPath;
          break;
        }
      }

      if (exePath) {
        foundGames.push({
          name: gameInfo.name,
          installRoot: path.join(installPath, '..'),
          gameExe: exePath,
          launcherExe: null
        });
      }
    }
  }
  
  return foundGames;
}

```

---

你的 `ipcMain.handle('getGachaUrl')` 函数目前也还没有加上处理鸣潮抽卡 URL（`wuthering`）的支持哦，这也可能导致即使找到了鸣潮程序，你也抓不到抽卡记录。

你想要我现在顺手帮你把抓取鸣潮抽卡记录的逻辑（例如 Kuro Games 专属缓存路径和日志正则）也一起修复并补充完整吗？