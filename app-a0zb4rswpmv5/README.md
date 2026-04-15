# 欢迎使用你的秒哒应用代码包
秒哒应用链接
    URL:https://www.miaoda.cn/projects/app-a0zb4rswpmv5

# 冒险者委托板计划系统

一个以冒险者委托板为主题的任务管理微信小程序，帮助用户通过游戏化的方式管理个人任务，完成任务获得金币奖励，并在冒险商店中兑换奖励。

## 项目简介

冒险者委托板计划系统是一款融合了 RPG 游戏元素的任务管理工具，用户可以：
- 创建不同类型的任务（限时、长期、截止、日常、重复）
- 设置任务难度等级（C/B/A/S）和金币奖励
- 完成任务获得金币，超时完成或放弃任务会有相应的奖惩机制
- 在冒险商店中自定义奖励商品并使用金币兑换
- 查看任务完成历程和统计数据
- 支持日常任务日历视图，直观展示每日完成情况

## 技术栈

- **前端框架**: Taro 4.x + React 18 + TypeScript
- **样式方案**: Tailwind CSS + UnoCSS (Material Design Icons)
- **状态管理**: Zustand + React Context
- **后端服务**: Supabase (PostgreSQL + Edge Functions)
- **构建工具**: Vite
- **代码规范**: Biome (ESLint + Prettier 替代方案)
- **包管理器**: pnpm

## 项目结构

```
├── src/
│   ├── app.config.ts              # Taro 应用配置（路由、TabBar）
│   ├── app.scss                   # 全局样式和主题变量
│   ├── app.tsx                    # 应用入口
│   ├── client/
│   │   └── supabase.ts            # Supabase 客户端配置
│   ├── components/                # 公共组件
│   │   ├── DailyTaskCalendar.tsx  # 日常任务日历组件
│   │   └── RouteGuard.tsx         # 路由守卫（登录鉴权）
│   ├── contexts/                  # React Context
│   │   ├── AuthContext.tsx        # 用户认证上下文
│   │   └── ThemeContext.tsx       # 主题切换上下文
│   ├── db/                        # 数据库操作封装
│   │   ├── api.ts                 # Supabase API 封装
│   │   └── types.ts               # 数据库类型定义
│   ├── pages/                     # 页面组件
│   │   ├── tasks/                 # 委托板（任务列表）
│   │   ├── records/               # 历程（任务记录）
│   │   ├── shop/                  # 冒险商店
│   │   ├── profile/               # 个人资料
│   │   ├── create-task/           # 创建任务
│   │   ├── edit-task/             # 编辑任务
│   │   ├── create-reward/         # 创建商品
│   │   ├── edit-reward/           # 编辑商品
│   │   ├── help/                  # 帮助说明
│   │   └── welcome/               # 欢迎页（登录）
│   └── assets/                    # 静态资源
│       └── icons/                 # TabBar 图标
├── supabase/
│   ├── migrations/                # 数据库迁移文件
│   └── functions/                 # Edge Functions
│       └── reset-account/         # 账户重置功能
├── config/                        # 构建配置
├── scripts/                       # 工具脚本
└── docs/                          # 项目文档
    └── prd.md                     # 产品需求文档
```

## 核心功能

### 1. 任务管理
- **任务类型**：
  - 限时任务：设定时长后开始倒计时
  - 长期任务：设定截止日期
  - 日常任务：每天自动生成新实例
  - 重复任务：可重复完成的常驻任务
- **任务操作**：创建、接取、完成、放弃、修改、撤回
- **奖励机制**：
  - 按时完成：100% 奖励
  - 超时完成：70% 奖励
  - 超时放弃：扣除 30% 金币（日常任务除外）
  - 未超时放弃：不扣除金币

### 2. 任务记录
- 查看所有已完成和已放弃的任务历史
- 按任务类型和难度筛选记录
- 日常任务日历视图：
  - 绿色：当日所有日常任务已完成
  - 橙色：当日日常任务部分完成
  - 红色：当日日常任务全部未完成
- 点击日期查看当日任务详情
- 支持删除单条记录

### 3. 冒险商店
- 自定义创建奖励商品（名称、描述、金币消耗、图标）
- 使用金币兑换奖励
- 查看兑换历史记录
- 编辑和删除商品

### 4. 用户系统
- 微信小程序一键登录
- 金币账户系统
- 个人资料管理
- 账户重置功能（清空所有数据）

### 5. 主题切换
- 支持亮色/暗色主题切换
- 主题偏好本地持久化

## 数据库设计

### 核心表结构

- **profiles**: 用户资料（金币余额、角色权限）
- **tasks**: 任务表（包含模板任务和实例任务）
- **task_records**: 任务记录表（历史完成记录）
- **rewards**: 奖励商品表
- **reward_redemptions**: 兑换记录表

### 关键特性

- 日常任务采用模板+实例机制，自动生成每日任务
- 14 天回溯补全机制，自动为未登录期间生成"未完成"记录
- RLS（行级安全策略）确保数据隔离
- 防重入锁机制避免并发刷新导致的数据重复

## 安装与运行

### 环境要求

- Node.js >= 18
- pnpm >= 8

### 安装依赖

```bash
pnpm install
```

### 开发模式

```bash
# 微信小程序开发模式
pnpm run dev:weapp

# H5 开发模式
pnpm run dev:h5
```

### 代码检查

```bash
# 运行 Biome 代码检查和格式化
pnpm run lint
```

### 构建生产版本

```bash
# 构建微信小程序
pnpm run build:weapp

# 构建 H5
pnpm run build:h5
```

## 配置说明

### 环境变量

创建 `.env` 文件并配置以下变量：

```env
# Supabase 配置
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

# 微信小程序配置（后端 Edge Function 使用）
WECHAT_MINIPROGRAM_LOGIN_APP_ID=your_app_id
WECHAT_MINIPROGRAM_LOGIN_APP_SECRET=your_app_secret
```

### 微信小程序配置

在 `project.config.json` 中配置小程序 AppID：

```json
{
  "appid": "your_miniprogram_appid"
}
```

## 开发指南

### 添加新页面

1. 在 `src/pages/` 下创建页面目录和 `index.tsx`
2. 在 `src/app.config.ts` 的 `pages` 数组中注册路由
3. 如需添加到 TabBar，在 `tabBar.list` 中配置

### 数据库操作

所有数据库操作应封装在 `src/db/api.ts` 中：

```typescript
import { supabase } from '@/client/supabase'

export const myApi = {
  async getData(userId: string) {
    const { data, error } = await supabase
      .from('my_table')
      .select('*')
      .eq('user_id', userId)
    if (error) throw error
    return data
  }
}
```

### 主题定制

在 `src/app.scss` 中修改 CSS 变量：

```scss
:root {
  --primary: 217 91% 60%;        // 主色调
  --difficulty-s: 350 89% 60%;   // S 级难度颜色
  --countdown-danger: 0 84% 60%; // 倒计时危险色
  // ...
}
```

## 常见问题

### 1. 日常任务没有自动生成

日常任务在用户进入小程序时通过 `refreshCyclicTasks` 自动刷新，确保：
- 任务模板的 `is_template` 字段为 `true`
- 任务类型为 `daily`
- 用户已登录

### 2. 金币余额不同步

金币余额存储在 `profiles` 表中，完成任务或兑换商品后会自动更新。如果不同步，尝试：
- 调用 `refreshProfile()` 手动刷新
- 检查 Supabase RLS 策略是否正确

### 3. 图标不显示

TabBar 图标需要放置在 `src/assets/icons/` 目录下，并在 `app.config.ts` 中使用相对路径引用：

```typescript
iconPath: './assets/icons/home_unselected.png'
```

## 贡献指南

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 许可证

Copyright © 2026 冒险者委托系统

---

**开发者**: 秒哒 AI  
**最后更新**: 2026-03-16
