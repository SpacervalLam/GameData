const { app, BrowserWindow } = require('electron');
const path = require('path');
const url = require('url');

console.log('Electron app starting...');

function createWindow() {
  console.log('Creating window...');
  let mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      devTools: true
    }
  });

  // 在开发环境中加载 Vite 开发服务器
  // 在生产环境中加载构建后的文件
  const isDev = process.env.NODE_ENV !== 'production';
  console.log('Is dev:', isDev);
  
  if (isDev) {
    console.log('Loading from http://localhost:5173');
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const buildPath = path.join(__dirname, '../build/index.html');
    console.log('Loading from build:', buildPath);
    mainWindow.loadURL(url.format({
      pathname: buildPath,
      protocol: 'file:',
      slashes: true
    }));
  }

  mainWindow.on('closed', function () {
    console.log('Window closed');
    mainWindow = null;
  });
  
  mainWindow.on('ready-to-show', function () {
    console.log('Window ready to show');
    mainWindow.show();
  });
  
  mainWindow.webContents.on('did-fail-load', function (event, errorCode, errorDescription) {
    console.log('Failed to load:', errorCode, errorDescription);
  });
  
  mainWindow.webContents.on('did-finish-load', function () {
    console.log('Finished loading');
  });
}

app.whenReady().then(() => {
  console.log('App ready');
  createWindow();

  app.on('activate', function () {
    console.log('App activated');
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  console.log('All windows closed');
  if (process.platform !== 'darwin') app.quit();
});

app.on('quit', function () {
  console.log('App quitting');
});
