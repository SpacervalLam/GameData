// 游戏匹配规则
export const GAME_RULES = [
  {
    id: 'genshin',
    name: '原神',
    registryKeywords: ['原神', 'Genshin Impact', 'GenshinImpact'],
    displayNameKeywords: ['原神', 'Genshin Impact'],
    exeNames: ['YuanShen.exe', 'GenshinImpact.exe'],
    possibleSubDirs: ['', 'Genshin Impact Game', 'Game'],
    searchFolders: ['Genshin Impact', 'GenshinImpact', '原神', 'Genshin Impact Game']
  },
  {
    id: 'starrail',
    name: '崩坏：星穹铁道',
    registryKeywords: ['崩坏：星穹铁道', 'Star Rail', 'Honkai: Star Rail', 'Honkai Star Rail'],
    displayNameKeywords: ['崩坏：星穹铁道', 'Star Rail', 'Honkai Star Rail'],
    exeNames: ['StarRail.exe'],
    possibleSubDirs: ['', 'Game', 'Star Rail Game'],
    searchFolders: ['Star Rail', 'Honkai Star Rail', '崩坏：星穹铁道', 'Star Rail Game']
  },
  {
    id: 'zenless',
    name: '绝区零',
    registryKeywords: ['绝区零', 'Zenless Zone Zero', 'ZenlessZoneZero'],
    displayNameKeywords: ['绝区零', 'Zenless Zone Zero', 'ZenlessZoneZero'],
    exeNames: ['ZenlessZoneZero.exe'],
    possibleSubDirs: ['', 'Game', 'ZenlessZoneZero Game'],
    searchFolders: ['ZenlessZoneZero', 'Zenless Zone Zero', '绝区零', 'ZenlessZoneZero Game']
  },
  {
    id: 'wuthering',
    name: '鸣潮',
    registryKeywords: ['鸣潮', 'Wuthering Waves', 'WutheringWaves'],
    displayNameKeywords: ['鸣潮', 'Wuthering Waves'],
    exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'],
    possibleSubDirs: ['', 'Wuthering Waves Game', 'Game', 'Client/Binaries/Win64'],
    searchFolders: ['Wuthering Waves', 'WutheringWaves', '鸣潮', 'Wuthering Waves Game']
  },
  {
    id: 'endfield',
    name: '明日方舟：终末地',
    registryKeywords: ['明日方舟：终末地', 'Arknights Endfield', 'ArknightsEndfield', '终末地', 'Endfield', 'ArknightsEnd', 'Hypergryph'],
    displayNameKeywords: ['明日方舟：终末地', 'Arknights Endfield', '终末地', 'Endfield'],
    exeNames: ['ArknightsEndfield.exe', 'Arknights Endfield.exe', 'Endfield.exe'],
    possibleSubDirs: ['', 'Arknights Endfield Game', 'Game', 'Client/Binaries/Win64', 'release', 'Hypergryph Launcher/games/Endfield Game', 'Hypergryph Launcher\\games\\Endfield Game'],
    searchFolders: ['Arknights Endfield', 'ArknightsEndfield', '明日方舟：终末地', 'Arknights Endfield Game', 'Hypergryph', 'Arknights', 'endfield', 'Hypergryph Launcher', 'games', 'Endfield Game']
  }
];

// 游戏日志模式
export const GAME_PATTERNS = {
  starrail: {
    name: '崩坏：星穹铁道',
    regex: /StarRail|崩坏：星穹铁道/i,
    exeNames: ['StarRail.exe'],
    logRegex: /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?StarRail_Data)[\\/]/i
  },
  zenless: {
    name: '绝区零',
    regex: /ZenlessZoneZero|绝区零/i,
    exeNames: ['ZenlessZoneZero.exe'],
    logRegex: /Discovering subsystems at path\s+([A-Za-z]:[\\/](?:[^\\/:"*?<>|]+[\\/])*ZenlessZoneZero_Data)/i
  },
  genshin: {
    name: '原神',
    regex: /Genshin Impact|原神/i,
    exeNames: ['YuanShen.exe', 'GenshinImpact.exe'],
    logRegex: /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?(?:GenshinImpact_Data|YuanShen_Data))[\\/]/i
  },
  wuthering: {
    name: '鸣潮',
    regex: /Wuthering Waves|鸣潮/i,
    exeNames: ['Wuthering Waves.exe', 'WutheringWaves.exe'],
    logRegex: /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?Wuthering Waves_Data)[\\/]/i
  },
  endfield: {
    name: '明日方舟：终末地',
    regex: /Endfield|明日方舟*终末地/i,
    exeNames: ['ArknightsEndfield.exe', 'Endfield.exe'],
    logRegex: /Loading player data from\s+([A-Za-z]:[\\/][^\r\n]+?ArknightsEndfield_Data)[\\/]/i
  }
};

// 游戏类型映射
export const GAME_TYPE_MAP = {
  'genshin': '原神',
  'starrail': '崩坏：星穹铁道',
  'zenless': '绝区零',
  'wuthering': '鸣潮',
  'endfield': '明日方舟：终末地'
};

// 注册表位置
export const REGISTRY_LOCATIONS = [
  // 64位软件注册表
  { hive: 'HKLM', key: '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall' },
  // 32位软件注册表
  { hive: 'HKLM', key: '\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall' },
  // 米哈游启动器专属注册表
  { hive: 'HKLM', key: '\\SOFTWARE\\miHoYo' },
  { hive: 'HKCU', key: '\\Software\\miHoYo' },
  // 鹰角网络专属注册表（明日方舟：终末地）
  { hive: 'HKLM', key: '\\SOFTWARE\\Hypergryph' },
  { hive: 'HKCU', key: '\\Software\\Hypergryph' },
  // 鹰角网络更多注册表位置
  { hive: 'HKLM', key: '\\SOFTWARE\\Arknights' },
  { hive: 'HKCU', key: '\\Software\\Arknights' },
  // Steam 注册表（通过Steam安装的游戏）
  { hive: 'HKLM', key: '\\SOFTWARE\\Valve\\Steam' },
  { hive: 'HKCU', key: '\\Software\\Valve\\Steam' },
  // Steam 安装的游戏注册表
  { hive: 'HKLM', key: '\\SOFTWARE\\WOW6432Node\\Valve\\Steam' }
];

// 常见的磁盘扫描路径
export const COMMON_DRIVES = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'Z'];
export const COMMON_DIRS = ['', 'Program Files', 'Program Files (x86)', 'Games', 'Game', 'miHoYo', 'HoYoPlay', 'Kuro Games', 'KuroGames', 'Hypergryph'];
export const COMMON_SUB_DIRS = ['', 'Game', 'Genshin Impact Game', 'Star Rail Game', 'ZenlessZoneZero Game', 'Wuthering Waves Game', 'Client/Binaries/Win64', 'Arknights Endfield Game', 'ArknightsEndfield'];

// 云游戏页面URL
export const CLOUD_GAME_URLS = {
  starrail: 'https://sr.mihoyo.com/cloud/#/',
  zenless: 'https://zzz.mihoyo.com/cloud-feat/#/',
  wuthering: 'https://mc.kurogames.com/',
  endfield: 'https://endfield.hypergryph.com/special/over-the-frontier'
};

// 兜底Banner URL
export const FALLBACK_BANNER_URLS = {
  zenless: 'https://fastcdn.mihoyo.com/mi18n/clgm_cn/m20241122hy3aqgc2dc/upload/212bc25add9a806c0e71b080c63343e1_7690853212964237538.png',
  wuthering: 'https://mc.kurogames.com/website-preface/video/bg/bg-poster.webp'
};

// 游戏厂商目录
export const GAME_VENDORS = ['miHoYo', 'Cognosphere', 'Kuro Games', 'Hypergryph'];