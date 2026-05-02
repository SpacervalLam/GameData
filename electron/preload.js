const { ipcRenderer, shell, contextBridge } = require('electron');

// 使用 contextBridge 安全地暴露 API 到渲染进程
contextBridge.exposeInMainWorld('electron', {
  ipcRenderer,
  shell
});

// 暴露获取官网大图的API
contextBridge.exposeInMainWorld('myAPI', {
  fetchBanner: () => ipcRenderer.invoke('fetchGameBanner', 'genshin'),
  fetchSrBanner: () => ipcRenderer.invoke('fetchGameBanner', 'starrail'),
  fetchZzzBanner: () => ipcRenderer.invoke('fetchGameBanner', 'zenless'),
  fetchWwBanner: () => ipcRenderer.invoke('fetchGameBanner', 'wuthering'),
  fetchEndfieldBanner: () => ipcRenderer.invoke('fetchGameBanner', 'endfield'),
  fetchGameIcon: (gameType) => ipcRenderer.invoke('fetchGameIcon', gameType),
  findGames: () => ipcRenderer.invoke('findGames'),
  launchGame: (gameType) => ipcRenderer.invoke('launchGame', gameType),
  openGameDirectoryDialog: (gameType) => ipcRenderer.invoke('openGameDirectoryDialog', gameType),
  getGachaUrl: (gameType) => ipcRenderer.invoke('getGachaUrl', gameType),
  fetchGachaPage: (url) => ipcRenderer.invoke('fetchGachaPage', url),
  savePlayerData: (uid, game, data, ttl) => ipcRenderer.invoke('savePlayerData', uid, game, data, ttl),
  getPlayerData: (uid, game) => ipcRenderer.invoke('getPlayerData', uid, game),
  saveGachaRecords: (uid, game, records) => ipcRenderer.invoke('saveGachaRecords', uid, game, records),
  getGachaRecords: (uid, game, limit) => ipcRenderer.invoke('getGachaRecords', uid, game, limit)
});
