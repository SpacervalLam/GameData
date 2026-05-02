# GameData

一款支持多款游戏的桌面应用程序，可查询玩家数据、抽卡记录分析、游戏启动器管理。

## 支持的游戏

| 游戏 | 支持功能 |
|------|----------|
| 原神 (Genshin Impact) | 玩家数据查询、抽卡记录分析、游戏启动 |
| 崩坏：星穹铁道 (Honkai: Star Rail) | 玩家数据查询、抽卡记录分析、游戏启动 |
| 绝区零 (Zenless Zone Zero) | 玩家数据查询、抽卡记录分析、游戏启动 |
| 鸣潮 (Wuthering Waves) | 游戏启动 |
| 明日方舟：终末地 (Arknights: Endfield) | 游戏启动 |

## 技术栈

- **前端框架**: React 19 + TypeScript
- **桌面框架**: Electron 40
- **构建工具**: Vite 7 + electron-builder
- **图表**: Chart.js + react-chartjs-2
- **数据库**: better-sqlite3
- **API**: Enka.Network

## 主要功能

### 玩家数据查询
- 通过 UID 获取玩家角色信息
- 展示角色详情：等级、命座/星魂、技能等级
- 展示武器/光锥/W-Engine 属性
- 展示圣遗物/遗器/驱动盘套装及属性
- 属性计算严格遵循游戏公式

### 抽卡记录分析
- 支持通过抽卡记录 URL 或本地文件获取记录
- 抽卡数据可视化统计
- 保底机制展示（软保底、硬保底）
- 支持 UIGF/SRGF 标准格式导出

### 游戏启动器
- 自动扫描 Windows 注册表检测已安装游戏
- 一键启动游戏
- 支持手动重新定位游戏目录
- 显示游戏大小及安装路径

## 开发

### 环境要求
- Node.js 18+
- Windows 10/11

### 安装依赖
```bash
npm install
```

### 开发模式
```bash
npm run dev          # Vite 开发服务器
npm run electron:dev # Electron 开发模式
```

### 构建
```bash
npm run build        # TypeScript 编译 + Vite 构建
npm run electron:build # Electron 应用打包
```

### 代码规范
```bash
npm run lint         # ESLint 检查
```

## 项目结构

```
GameData/
├── electron/           # Electron 主进程代码
│   └── preload.js      # 预加载脚本
├── public/
│   └── API-docs/        # 游戏数据静态资源
│       └── store/
│           ├── gi/      # 原神数据
│           ├── hsr/     # 星穹铁道数据
│           └── zzz/     # 绝区零数据
├── src/
│   ├── api/             # API 服务
│   ├── components/      # React 组件
│   ├── config/          # 配置文件
│   ├── ipc/             # Electron IPC 通信
│   ├── services/        # 业务服务层
│   ├── types/           # TypeScript 类型定义
│   ├── utils/           # 工具函数
│   ├── App.tsx          # 主应用组件
│   └── main.js          # Electron 入口
├── dist-electron/       # 构建输出目录
└── package.json
```

## 数据来源

- 原神、星穹铁道、绝区零角色及物品数据来自 [Enka.Network](https://enka.network/)
- 鸣潮数据来自库洛游戏
- 明日方舟：终末地数据来自鹰角网络

## 注意事项

- 本应用仅供个人学习研究使用
- 抽卡记录功能需要游戏内访问过抽卡历史记录页面
- 部分功能需要以管理员权限运行（游戏启动器）
