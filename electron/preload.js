
  const { ipcRenderer, shell } = require('electron');

  // 暴露 ipcRenderer 和 shell 到全局对象
  window.ipcRenderer = ipcRenderer;
  window.electron = {
    ipcRenderer,
    shell
  };
  