# xiaov2board 管理后台（React 19 + Ant Design 6.7.4）

使用 **React 19 + TypeScript + Vite 8 + Ant Design 6.7.4** 重写的 xiaov2board 管理后台，覆盖原版后台的菜单、页面能力与接口契约，并支持两种部署方式：

- **独立目录并行部署**：部署到 `public/admin-antd/`，与原版后台并行使用。
- **直接覆盖原版 JS/CSS（推荐）**：只替换 `public/assets/admin/` 下的静态文件，不修改原版 `admin.blade.php`，生产环境无需 npm / Node。

## 特性

- **页面与菜单对齐原版**：共 17 个业务页面，侧边栏分组、表头列顺序、筛选器、抽屉字段顺序与交互逻辑对齐原版后台。
- **亮 / 暗双主题**：内置「墨海灰蓝」主题，亮暗配色集中维护在 `src/theme/palette.ts`，同步驱动 Ant Design token 与 CSS 变量，并兼容原版 `localStorage["dark_mode"]`。
- **登录态互通**：复用 `localStorage["authorization"]`，与默认后台共享登录态；统一处理 403 / 422 与 Blob 下载错误。
- **完整的加载与交互反馈**：
  - 路由切换淡入动画、通用页面骨架、仪表盘完整首屏骨架；
  - 表格空状态统一组件、移动端遮罩淡入与滚动锁定；
  - 表格行内开关、订单状态操作、用户详情加载均有请求中锁定；
  - 复制券码 / 卡密 / 通知地址 / 订阅地址 / 安装指令后有图标成功反馈。
- **工单外链图片预览**：支持识别 `http(s)` 位图链接与 Markdown 图片语法 `![说明](URL)`，点击可放大预览；仅放行 `png / jpg / jpeg / gif / webp / bmp / avif`，其他内容保持纯文本并自动转义。
- **运行时配置**：无需重新构建即可通过 `runtime-config.json` 或原版 Blade 注入的 `window.settings` 适配不同站点与后台路径。

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | React 19.3 + TypeScript 5.9 |
| 构建 | Vite 8 + `@vitejs/plugin-react` |
| UI | Ant Design 6.7.4 + `@ant-design/icons` 6.3 |
| 路由 | React Router 7（`HashRouter`） |
| 请求 | Axios（统一 `/api/v1` 与 `/{securePath}` 前缀） |
| 图表 | ECharts 6（按需注册）+ `echarts-for-react` |
| 时间 / Markdown | dayjs（中文 locale）、marked |
| 代码规范 | TypeScript 严格模式、`@ant-design/cli lint` |

## 功能页面

| 分组 | 页面 | 路由 | 主要能力 |
| --- | --- | --- | --- |
| 登录 | 登录 / 忘记密码 | `#/login` | 管理员登录、邮箱验证码重置密码、验证码倒计时 |
| 概览 | 仪表盘 | `#/dashboard` | 指标卡、趋势概览、运营待办、今日/昨日节点与用户流量排行 |
| 设置 | 系统配置 | `#/settings/system` | 11 个 Tab：站点、安全、订阅、充值、工单、邀请与佣金、个性化、节点、邮件、Telegram、APP；按 Tab 跟踪未保存修改 |
| 设置 | 支付配置 | `#/settings/payment` | 支付方式列表、动态网关表单、手续费、通知地址复制、启停、拖拽排序 |
| 设置 | 主题配置 | `#/settings/theme` | 前台主题列表、主题参数编辑、激活主题 |
| 服务器 | 节点管理 | `#/nodes` | 8 种协议动态表单、状态圆点、筛选、显隐开关、复制/删除、拖拽与上下移排序、安装指令复制 |
| 服务器 | 权限组管理 | `#/server/group` | 权限组列表、新建/编辑、删除 |
| 服务器 | 路由管理 | `#/server/route` | 路由列表、动作与匹配规则、新建/编辑、删除 |
| 财务 | 订阅管理 | `#/plans` | 套餐列表、价格与流量配置、销售/续费开关、拖拽排序、删除、抽屉编辑 |
| 财务 | 订单管理 | `#/orders` | 订单筛选与统计、详情弹窗、状态修改、佣金状态、分配订单 |
| 财务 | 优惠券管理 | `#/coupons` | 金额/比例券、使用限制、单张/批量生成 CSV、启停、编辑/删除、券码复制 |
| 财务 | 礼品卡管理 | `#/giftcards` | 余额/时长/流量等类型、单张/批量生成 CSV、编辑/删除、卡密复制 |
| 用户 | 用户管理 | `#/users` | 筛选分页、新建/编辑抽屉、批量生成 CSV、封禁、重置订阅、导出、批量邮件、分配订单、流量记录、复制订阅 URL |
| 用户 | 公告管理 | `#/notices` | 公告列表、显示开关、标签、配图、新建/编辑、删除 |
| 用户 | 工单管理 | `#/tickets` | 状态/回复状态/邮箱筛选、详情抽屉（10 秒轮询）、会话回复、外链图片预览、关闭工单 |
| 用户 | 知识库管理 | `#/knowledge` | 分类与多语言、Markdown/HTML 编辑与预览、拖拽排序、新建/编辑、删除 |
| 指标 | 队列监控 | `#/queue` | 队列总览、作业负载、Horizon 状态，30 秒自动刷新 |

## 目录结构

```text
.
├── src/
│   ├── api/            # 按业务域拆分的接口函数
│   ├── auth/           # 登录态 Context
│   ├── components/     # 通用组件（筛选抽屉、表格空状态、设置表单、工单消息等）
│   ├── hooks/          # 行级 pending、复制成功反馈
│   ├── layout/         # 侧边栏、顶栏、菜单配置
│   ├── lib/            # HTTP、运行时配置、格式化、常量、节点表单、工单解析
│   ├── pages/          # 17 个业务页面
│   ├── theme/          # 亮暗主题调色板与 Context
│   ├── types/          # 后端接口类型
│   ├── App.tsx         # Provider、登录守卫与路由
│   ├── main.tsx        # 入口
│   └── styles.css      # 全局样式与布局变量
├── scripts/            # 配置同步、构建打包、部署与安装脚本
├── docs/               # 方案、进度与部署教程
├── vite.config.ts      # 标准构建（app.js / app.css + 按页分包）
├── vite.config.legacy.ts # 直接覆盖版构建（单文件 IIFE：umi.js / umi.css）
├── .env.example        # 本地开发环境变量示例
└── package.json
```

## 快速开始

### 环境要求

- Node.js `^20.19.0` 或 `>=22.12.0`（Vite 8 要求）
- npm
- 如需生成运行时配置或部署，需要可访问面板目录及 PHP CLI

### 本地开发

```bash
npm install
cp .env.example .env.development
```

编辑 `.env.development`：

```dotenv
VITE_PROXY_TARGET=https://panel.example.com
VITE_SECURE_PATH=your-secure-path
```

启动开发服务器：

```bash
npm run dev
```

默认访问 `http://localhost:5173`，`/api` 请求会代理到 `VITE_PROXY_TARGET`。

### 运行时配置

应用启动时按以下优先级读取配置：

1. `window.__ADMIN_CONFIG__`
2. 原版 Blade 注入的 `window.settings`
3. 同目录 `runtime-config.json`
4. 开发环境变量 `VITE_SECURE_PATH`

支持字段：`title`、`securePath`、`logo`、`version`、`appUrl`、`backgroundUrl`、`theme`（其中 `theme` 仅兼容读取原版配置，不控制当前管理后台主题）。

可从面板配置生成白名单 `runtime-config.json`：

```bash
npm run sync:config -- --panel /www/wwwroot/your-panel --out public/runtime-config.json
```

`runtime-config.json` 只包含站点展示所需的非敏感字段，不包含 Token、数据库口令或 `APP_KEY`，并已被 `.gitignore` 忽略。

## 构建与部署

### 构建产物说明

| 命令 | 产出 | 用途 |
| --- | --- | --- |
| `npm run build` | `dist/app.js`、`dist/app.css`、`dist/assets/*` | 独立目录部署、固定入口 Blade 方案 |
| `npm run build:legacy` | `dist-legacy/umi.js`、`dist-legacy/umi.css` | 直接覆盖原版 `assets/admin/` 的单文件 IIFE |

### 模式 A：独立目录并行部署（保留原版后台）

```bash
npm run build
node scripts/deploy.mjs --panel /www/wwwroot/your-panel --dir admin-antd
```

脚本会构建并把产物原子复制到 `public/admin-antd/`，同时生成 `runtime-config.json`、同步文件属主权限并保留最近 3 个备份。访问 `https://panel.example.com/admin-antd/`（或实际部署目录）即可使用，原后台地址保持不变。

### 模式 B：直接覆盖原版 JS/CSS（推荐，生产无需 npm）

本地打包：

```bash
npm run pack:legacy
```

将生成 `release-legacy/admin-direct.tar.gz`，包含：

- `admin/umi.js`（单文件 IIFE 应用）
- `admin/umi.css`
- 空的 `vendors.async.js`、`components.async.js`、`components.chunk.css`
- `install.php`

上传到生产服务器后解压并执行：

```bash
rm -rf /tmp/admin-direct && mkdir -p /tmp/admin-direct
tar -xzf admin-direct.tar.gz -C /tmp/admin-direct
php /tmp/admin-direct/install.php /www/wwwroot/your-panel
```

脚本会：

1. 首次安装时备份原版 5 个静态文件到 `storage/app/admin-direct-backup/<时间戳>/`；
2. 原子替换 `public/assets/admin/` 下 5 个文件，并同步属主权限；
3. 不修改 `resources/views/admin.blade.php`；
4. 若检测到旧的 Blade 替换方案，会自动还原原版 Blade 并清理旧替换目录。

更新后刷新后台页面即可；若浏览器或 CDN 缓存了旧 `umi.js`，需要强制刷新或清理缓存。详细教程与回滚方式见 [`docs/REPLACE_DEFAULT_ADMIN.md`](docs/REPLACE_DEFAULT_ADMIN.md)。

### 测试环境部署备份规则

- 每次覆盖部署测试环境前，将当前 `public/assets/admin/` 完整备份到 `.claude/deploy-backups/admin-<时间戳>/`，时间戳格式为 `YYYYMMDDHHmmss`。
- 本地部署备份仅保留最近 2 份，完成新备份后立即清理更早的目录，避免备份持续堆积。
- 面板内的 `storage/app/admin-direct-backup/` 为原版资源首次备份，不纳入上述滚动清理，确需释放空间时再手动删除。

### 旧版 Blade 替换方案

仓库保留了固定入口 Blade 方案相关脚本，便于需要自定义独立入口的场景：

- `npm run pack:admin`：生成 `release/admin-replacement.tar.gz`（含 `admin.blade.php` 与 `install.php`）
- `npm run replace:admin`：构建并直接替换面板后台入口（需要 Node/PHP）
- `npm run restore:admin`：从备份还原原版 `admin.blade.php` 并清理替换资源

恢复步骤见 [`docs/RESTORE_DEFAULT_ADMIN.md`](docs/RESTORE_DEFAULT_ADMIN.md)。

## 可用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器（带 `/api` 代理） |
| `npm run build` | 类型检查并构建标准产物（`dist/`） |
| `npm run build:legacy` | 构建直接覆盖版单文件产物（`dist-legacy/`） |
| `npm run preview` | 预览标准构建 |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm run sync:config` | 从面板配置生成白名单 `runtime-config.json` |
| `npm run deploy` | 构建并部署到面板 `public/<dir>/` |
| `npm run pack:legacy` | 构建并生成直接覆盖版 `admin-direct.tar.gz` |
| `npm run pack:admin` | 构建并生成固定入口 Blade 方案发布包 |
| `npm run replace:admin` | 使用固定入口 Blade 方案替换原版后台入口 |
| `npm run restore:admin` | 恢复被固定入口 Blade 方案替换的原版后台 |

## 主题与界面约定

- 主题配色与语义状态色统一在 `src/theme/palette.ts` 定义，并同步为根节点 CSS 变量（`--v2-*`）与 Ant Design `ConfigProvider` token；完整规范见 [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)。
- **墨海灰蓝**：
  - 亮色：主色 `#245b9e`，页面底色 `#f2f4f8`，侧栏 `#f8fafc`，卡片 `#ffffff`；
  - 暗色：主色 `#7aa2f7`，页面底色 `#0f172a`，卡片 `#172033`，浮层 `#202c42`。
- 语义状态色（success / warning / danger / info / neutral）同时驱动 Ant Design 语义 token、`StatusTag` 与提示条；不再混用 Ant Design 默认蓝或原版协议彩色标签。
- 表格行操作统一使用 `⋯` 菜单（`RowActions`），状态统一使用 `StatusTag`，主操作每页仅保留一个 primary 按钮。
- 金额统一经 `formatMoney` 读取站点货币符号，日期统一输出 `YYYY-MM-DD HH:mm` / `YYYY-MM-DD`，全站启用等宽数字。
- 用户手动切换的模式保存在 `localStorage["admin-theme"]`，同时写入兼容原版的 `localStorage["dark_mode"]`（`1` / `0`）。
- 所有新增动效均需兼容 `prefers-reduced-motion: reduce`；样式不依赖 `.ant-*` 内部选择器，统一通过主题 token、组件属性和语义 classNames/styles 实现。

## 安全与提交约定

- 工单消息使用 React 文本节点渲染，不使用 `dangerouslySetInnerHTML`；外链图片协议仅允许 `http` / `https`，后缀仅允许常见位图格式。
- `.env`、`.env.*`（保留 `.env.example`）、`runtime-config.json`、`.claude/`、`dist*`、`release*`、证书与私钥、日志文件均已被 `.gitignore` 忽略。
- 请勿把面板真实域名、`secure_path`、服务器路径、Token 或管理员凭据写入文档、脚本默认值或提交记录。

## 质量检查

```bash
npm run typecheck
npx antd lint src --format json
npm run build
npm run pack:legacy
```

当前项目以类型检查、Ant Design 规范检查和构建验证为主，尚未配置独立的单元测试或浏览器端 E2E 测试套件。

## 文档

- 设计系统规范：[`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)
- 重写方案与接口清单：[`docs/REWRITE_PLAN.md`](docs/REWRITE_PLAN.md)
- 实施进度：[`docs/PROGRESS.md`](docs/PROGRESS.md)
- 直接覆盖原版 JS/CSS 部署教程：[`docs/REPLACE_DEFAULT_ADMIN.md`](docs/REPLACE_DEFAULT_ADMIN.md)
- 恢复原版后台步骤：[`docs/RESTORE_DEFAULT_ADMIN.md`](docs/RESTORE_DEFAULT_ADMIN.md)
- 前端 Skills 审计报告：[`docs/SKILLS_AUDIT.md`](docs/SKILLS_AUDIT.md)
