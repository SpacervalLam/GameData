
  const { ipcRenderer } = require('electron');

  // 暴露 ipcRenderer 到全局对象
  window.ipcRenderer = ipcRenderer;
  window.electron = {
    ipcRenderer
  };
  