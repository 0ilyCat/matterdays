# ⏰ MatterDays — 时间有温度

<div align="center">

**「时光摆渡人」参赛作品 · 腾讯龙虾比赛 赛道七**

*让每一个重要节点都被温柔提醒*

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

</div>

---

## 📖 作品简介

MatterDays 是一款**"有温度"的智能日程管理 AI Agent**，聚焦校园求职与社交关系场景。

在时间碎片化的时代，我们被海量校招邮件、面试通知、截止提醒淹没，却又顾不上回头看看身边的人。MatterDays 帮助大学生从纷繁的消息中**自动提取关键时间节点**，一键创建日程；同时通过联系人管理和用户画像系统，让 AI 记住你关心的人和你的偏好，提供个性化社交建议。

> 核心创新：「**日程温度系统**」—— 每个日程根据紧急程度、优先级、事件类型自动计算 0-100 的"温度值"，用直观的色彩温度让用户感知时间的流逝与重要事项的临近。

---

## ✨ 核心特性

### 🌡️ 日程温度系统
综合**时间紧迫度(40分) + 优先级(35分) + 事件类型(25分)**，为每个日程计算 0-100 的温度值，五级色彩直观展示：
- 🔴 紧急 (80+) · 🟠 重要 (60-79) · 🟡 普通 (40-59) · 🔵 低优先 (20-39) · 🟢 轻松 (0-19)

### 🤖 双引擎 AI 分析
- **LLM 模式**：Function Calling 实现精确 NER 实体识别，支持**多日程同时提取**
- **正则引擎**：6 种日期格式本地匹配，LLM 不可用时自动降级
- 支持 Qwen / DeepSeek / GLM-5.1 / SiliconFlow / OpenRouter / Ollama

### 💬 千问风格 AI 多轮对话
- SSE 流式输出 + 打字机效果
- **6 个 Function Calling 工具**：日程创建、联系人查询/记忆、社交建议、用户画像更新
- 被动记忆双轨钩子：自动提取"他人信息"和"自身信息"

### 👥 智能联系人管理
- 自由属性系统 + 7 种属性自动分类
- **纪念日计算引擎**：生日推算、年度循环、里程碑检测（100/200/365/500/1000天...）
- **AI 建议引擎**：打包联系人+用户画像双向上下文，生成个性化社交建议

### 🎨 氛围引擎 Ambience
- 实时天气（Open-Meteo 免费 API）+ 自动 IP 定位
- **24 种天气主题** × **4 个时段（黎明/白天/黄昏/夜晚）**
- **6 种粒子特效**：雨滴❄️雪花☁️云朵🌫️薄雾⚡闪电⛈️雷暴
- Unsplash 精选背景图片 + 对比度自适应

### 📊 功能全景

| 模块 | 说明 |
|------|------|
| 🏠 **仪表盘** | 时段问候语 + 天气卡片 + 紧急日程 + 温度概览条 + AI 智能提醒面板 |
| 📝 **日程提取** | 粘贴文本 → AI/正则分析 → 确认导入（支持多日程、图标选择） |
| 💬 **AI 对话** | 千问风格双栏布局，会话管理，6 个 FC 工具，流式输出 |
| 📅 **日历视图** | 月历网格 + emoji 图标预览 + 日期详情面板 |
| 📧 **邮件中心** | 8 封 mock 邮件 → 自动扫描 → 过滤 → 批量导入 |
| 👥 **联系人** | 卡片式列表 + 自由属性 + 纪念日引擎 + AI 建议 |

---

## 🛠 技术栈

| 层级 | 技术 |
|------|------|
| **前端** | HTML5 · CSS3 · Vanilla JavaScript（零框架、零依赖） |
| **设计** | 毛玻璃(Glassmorphism) + 新拟态(Neumorphism) 混合风格 |
| **字体** | Google Fonts：Pacifico(品牌) + Inter(UI) |
| **持久化** | 浏览器 localStorage（9 个 key） |
| **提醒** | Browser Notification API + Toast 通知 |
| **AI** | OpenAI 兼容 API · Function Calling · SSE 流式输出 |
| **天气** | Open-Meteo 免费 API（无需 Key） |
| **路由** | Hash SPA（6 个一级路由） |
| **背景** | Unsplash 精选照片（天气 × 时段组合） |

---

## 🚀 快速开始

### 方式一：直接打开

```bash
# 双击 index.html 即可在浏览器中运行
# 无需服务器，无需安装依赖
```

### 方式二：本地服务器

```bash
# 使用任意静态服务器
python -m http.server 8080
# 或
npx serve .
```

### 默认 LLM 配置

内置 DashScope + GLM-5.1 默认配置，打开即可使用 AI 功能。也可点击导航栏齿轮图标自定义配置：

1. 选择快捷预设或手动填写 Base URL / API Key / Model
2. 点击「测试连接」验证
3. 点击「保存设置」

---

## 📁 项目结构

```
matterdays/
├── README.md                   项目说明（本文件）
├── SPEC.md                     详细功能规格说明
├── index.html                  SPA 主入口
├── css/
│   └── style.css               全局样式（毛玻璃/新拟态设计系统）
├── js/
│   ├── app.js                  应用入口（路由分发、初始化）
│   ├── utils.js                工具函数
│   ├── storage.js              localStorage 封装
│   ├── schedule.js             日程管理器（温度计算）
│   ├── reminder.js             提醒系统
│   ├── llm.js                  LLM 客户端（FC 工具定义、流式输出）
│   ├── calendar.js             日历视图
│   ├── dashboard.js            仪表盘
│   ├── mail.js                 邮件模块（V2 自动扫描）
│   ├── agent/
│   │   ├── agent.js            日程提取引擎
│   │   ├── agent-chat.js       AI 多轮对话
│   │   ├── agent-sessions.js   会话列表管理
│   │   ├── agent-tools.js      6 个 FC 工具实现
│   │   └── agent-profile.js    用户画像系统
│   ├── contacts/
│   │   ├── contacts.js          联系人核心
│   │   ├── contacts-editor.js  编辑弹窗
│   │   └── contacts-engines.js 纪念日计算 & AI 建议引擎
│   └── ambience/
│       ├── ambience-data.js     天气数据定义
│       ├── ambience-weather.js  天气 API 调用
│       ├── ambience-time.js     时段检测
│       ├── ambience-particles.js粒子动画
│       ├── ambience-renderer.js 视觉渲染
│       ├── ambience-city.js     城市选择器
│       └── ambience.js          组合器
└── assets/
    └── images/                 （图标使用 emoji + 内联 SVG）
```

---

## 🧭 赛题契合

> **赛道七：「时间有温度」**
> 
> 聚焦**时间管理与效率提升**、**AI 社交**、**个人成长**、**情感连接**

| 赛题要求 | MatterDays 实现 |
|----------|----------------|
| 日程提醒有温度 | 温度系统 + 时段问候语 + 天气氛围 |
| 数字通讯录有温度 | 纪念日引擎 + AI 社交建议 + 里程碑检测 |
| AI 社交 | 多轮对话 + 用户画像 + 被动记忆 |
| 个人成长 | 月度统计 + 温度趋势 + 智能提醒 |

---

## 👥 队伍信息

- 🏷️ **队名**：时光摆渡人
- 🏆 **赛道**：赛道七「时间有温度」
- 📮 **提交邮箱**：lechen@tencent.com
- 🗓️ **比赛时间**：2026 年 4 月 23 日

---

## 📄 License

MIT License © 2025 时光摆渡人
