# 🍽️ 吃喝拉撒 v1.0

> 全方位记录生活起居：吃、喝、拉、撒，养成健康好习惯。

[![Electron](https://img.shields.io/badge/Electron-Desktop_App-blue?logo=electron)](https://www.electronjs.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)]()

一个基于 **Electron** 开发的桌面端日常习惯追踪应用，帮助你记录和管理饮食、饮水、排便和排尿情况，培养健康的生活习惯。数据全部本地存储，保护隐私安全。

---

## ✨ 功能特性

### 🍜 饮食记录
- 记录每日三餐及加餐内容（早餐 / 午餐 / 晚餐 / 加餐）
- 日历视图查看历史饮食记录
- 支持在线编辑和删除已有记录
- 点击日历日期可查看当日详情

### 💧 喝水提醒
- 自定义喝水提醒间隔（15 / 30 / 45 / 60 分钟或自定义时长）
- 倒计时显示下次喝水时间 + 进度条
- 弹窗交互式提醒（"我喝了"/"我没喝"按钮）
- 统计今日 / 本周累计喝水次数
- 一键重置倒计时

### 💩 排便打卡
- 一键打卡记录排便时间和备注
- 日历视图标记打卡日期（带 emoji 图标）
- 本周 / 本月统计数据切换
- 支持历史记录编辑与删除
- 撤销上次打卡操作

### 💦 排尿打卡
- 快速排尿情况打卡
- 日历视图直观展示打卡记录
- 完整的增删改查功能
- 数据统计分析（本周 / 本月）

### 🎛️ 通用功能
- 左侧功能开关侧边栏 — 可按需启用 / 禁用各模块
- 底部简洁圆点导航栏
- 所有数据通过 `localStorage` 本地持久化存储
- 精美的 UI 设计（毛玻璃卡片、渐变配色、流畅动画）

---

## 📦 安装运行

### 环境要求

- [Node.js](https://nodejs.org/) >= 16
- npm 或 yarn

### 克隆仓库

```bash
git clone https://github.com/vaxicy/daily-tracker.git
cd daily-tracker
```

### 安装依赖

```bash
npm install
```

### 启动应用

```bash
npm start
```

### 打包分发

```bash
# Windows
npm run build:win

# macOS
npm run build:mac

# Linux
npm run build:linux
```

打包产物输出到 `dist/` 目录。

---

## 🛠️ 技术栈

| 技术 | 说明 |
|------|------|
| [Electron](https://www.electronjs.org/) | 跨平台桌面应用框架 |
| 原生 JavaScript | 无框架依赖，轻量高效 |
| CSS3 | 毛玻璃效果、渐变、动画等现代化 UI |
| localStorage | 本地数据持久化 |
| IPC 通信 | 主进程 / 渲染进程间消息传递 |

---

## 📁 项目结构

```
daily-tracker/
├── main.js           # Electron 主进程入口
├── preload.js        # 预加载脚本（IPC 桥接）
├── index.html        # 主界面 HTML + CSS
├── app.js            # 渲染进程业务逻辑
├── assets/           # 图标等静态资源
├── package.json      # 项目配置 & 构建脚本
└── README.md         # 项目说明文档
```

---

## 🚀 使用指南

1. 启动应用后进入主界面
2. 使用底部**四个小圆点导航**切换功能模块：
   - 🟠 **饮食记录** — 记录每日吃喝
   - 🔵 **喝水提醒** — 定时喝水打卡
   - 🟣 **排便打卡** — 排便记录统计
   - 🟢 **排尿打卡** — 排尿记录统计
3. 点击左侧边缘的 **▶ 按钮** 打开侧边栏，可按需开启 / 关闭各模块
4. 点击日历日期可查看历史记录详情
5. 各模块记录均支持**在线编辑**和**删除**

---

## 🔒 隐私说明

- ✅ 所有数据仅存储在本地（localStorage）
- ✅ 不上传任何数据至远程服务器
- ✅ 无需联网即可正常使用
- ✅ 无需注册账号
- ✅ 用户完全掌控自己的数据

---

## 🤝 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到远程 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

---

## 📄 开源协议

本项目基于 [MIT](LICENSE) 协议开源。

---

## 💖 支持

如果这个项目对你有帮助，欢迎给个 Star ⭐️

---

<p align="center">Made with ❤️ by <a href="https://github.com/vaxicy">vaxicy</a></p>
