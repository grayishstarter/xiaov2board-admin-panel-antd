# xiaov2board 管理后台 Ant Design 6.7.4 重写方案

> 目标目录：`/path/to/admin-panel`
> 参考项目：`/path/to/reference-admin-panel`（Vue 3 新主题，含完整后台 API 整理与页面能力清单）
> 后端面板：`/www/wwwroot/your-panel`（Laravel 8 / xiaov2board）
> 编写时间：2026-12-19

## 1. 目标与范围

使用 **React 19 + TypeScript + Vite 8 + Ant Design 6.7.4** 完整重写 xiaov2board 管理后台，覆盖原有默认后台与 Vue 新主题的全部页面能力，并保持后端零改动。

- 入口与旧新主题一致：独立静态站点，部署到面板 `public/admin-antd/`（可配置目录）。
- 共享 `localStorage["authorization"]` 登录态，可和默认后台并行使用。
- 所有接口路径、请求方式、字段约定以参考项目 `docs/ADMIN_API.md` 与 `src/api/*.ts` 为事实源。
- 不修改面板任何已跟踪文件；沿用运行时配置 `runtime-config.json` 注入 `securePath` 等白名单字段。

## 2. 技术选型

| 类别 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | React 19 + TypeScript 5.9 | Ant Design 6 官方主力 |
| 构建 | Vite 8 + `@vitejs/plugin-react` | 相对 `base: './'`，可任意目录名部署 |
| UI | **Ant Design 6.7.4** + `@ant-design/icons` 6 | ConfigProvider 主题 token、暗色算法、中文 locale |
| 路由 | React Router 7（HashRouter） | 与旧主题 `#/xxx` 路由兼容 |
| 请求 | Axios | 统一封装 `/api/v1`、管理前缀、401/403/422 处理、Blob/文本下载 |
| 数据 | 轻量自定义 hooks（按页面维护 loading/分页/刷新） | 不引入额外状态库，降低包体与复杂度 |
| 图表 | ECharts 6 + echarts-for-react | 仪表盘趋势与排行 |
| 时间 | dayjs | Ant Design 6 内置日期库，统一时间戳格式化 |
| Markdown | marked | 知识库预览渲染 |
| 图标 | `@ant-design/icons` | 不再引入 Font Awesome |

## 3. 目录规划

```text
admin-panel/
├── docs/
│   ├── REWRITE_PLAN.md          # 本方案
│   └── PROGRESS.md              # 分阶段进度与验收记录
├── scripts/
│   ├── sync-runtime-config.mjs  # 从面板生成 runtime-config.json
│   └── deploy.mjs               # 构建并原子部署到面板 public/admin-antd
├── src/
│   ├── main.tsx / App.tsx
│   ├── lib/          # http、runtime、format、constants、markdown
│   ├── types/api.ts  # 接口类型
│   ├── api/          # 按业务划分的接口函数
│   ├── auth/         # 登录态 Context
│   ├── layout/       # 侧边栏、顶栏、路由守卫
│   ├── components/   # 复用组件（筛选栏、统计卡、协议表单等）
│   └── pages/        # 17 个业务页面
└── .claude/          # 上下文摘要、操作日志、验证报告
```

## 4. 页面与接口范围

| 分组 | 页面 | 路由 | 核心接口 |
| --- | --- | --- | --- |
| 登录 | 登录/忘记密码 | `#/login` | `passport/auth/login`、`user/checkLogin`、`user/info`、`passport/comm/sendEmailVerify`、`passport/auth/forget` |
| 概览 | 仪表盘 | `#/dashboard` | `stat/getOverride`、`stat/getOrder`、`stat/getServerTodayRank`、`stat/getServerLastRank`、`stat/getUserTodayRank`、`stat/getUserLastRank`、`system/*` |
| 设置 | 系统配置（11 Tab） | `#/settings/system` | `config/fetch|save|getEmailTemplate|getThemeTemplate|setTelegramWebhook|testSendMail` |
| 设置 | 支付配置 | `#/settings/payment` | `payment/fetch|getPaymentMethods|getPaymentForm|save|drop|show|sort` |
| 设置 | 主题配置 | `#/settings/theme` | `theme/getThemes|getThemeConfig|saveThemeConfig` |
| 服务器 | 节点管理 | `#/nodes` | `server/manage/getNodes|sort`、`server/{protocol}/save|update|drop|copy`（8 协议） |
| 服务器 | 权限组管理 | `#/server/group` | `server/group/fetch|save|drop` |
| 服务器 | 路由管理 | `#/server/route` | `server/route/fetch|save|drop` |
| 财务 | 订阅管理 | `#/plans` | `plan/fetch|save|update|drop|sort` |
| 财务 | 订单管理 | `#/orders` | `order/fetch|detail|update|assign|paid|cancel` |
| 财务 | 优惠券管理 | `#/coupons` | `coupon/fetch|generate|drop|show` |
| 财务 | 礼品卡管理 | `#/giftcards` | `giftcard/fetch|generate|drop` |
| 用户 | 用户管理 | `#/users` | `user/fetch|getUserInfoById|update|generate|ban|delUser|allDel|resetSecret|sendMail|dumpCSV`、`stat/getStatUser` |
| 用户 | 公告管理 | `#/notices` | `notice/fetch|save|drop|show` |
| 用户 | 工单管理 | `#/tickets` | `ticket/fetch|reply|close` |
| 用户 | 知识库管理 | `#/knowledge` | `knowledge/fetch|getCategory|save|drop|show|sort` |
| 指标 | 队列监控 | `#/queue` | `system/getQueueStats|getQueueWorkload|getSystemStatus` |

## 5. 分阶段实施步骤

### 阶段 0：工程初始化与基础设施
1. 创建 `package.json`、Vite/TS 配置、`index.html`、基础样式。
2. 安装 React 19、Ant Design 6.7.4、React Router 7、Axios、ECharts、dayjs、marked。
3. 实现运行时配置加载、HTTP 封装（统一错误提示、401 跳转、文件下载）、接口类型与 API 模块。
4. 搭建登录态 Context、Hash 路由、路由守卫、Ant Design 主题（亮/暗色）、`AppLayout`（侧边栏/顶栏/移动端抽屉/面包屑）。
5. 实现登录页（登录 + 忘记密码流程）。
6. 验收：`npm run typecheck`、`npm run build` 通过，登录态可恢复，未登录访问跳转登录页。

### 阶段 1：概览与核心业务页
1. 仪表盘：8 个统计卡、快捷入口、趋势图、节点/用户流量排行、待处理工单提醒。
2. 用户管理：筛选、分页、详情抽屉、编辑/新建、批量生成（CSV）、封禁/解封、重置订阅、导出 CSV、批量邮件、删除。
3. 订单管理：列表筛选、详情抽屉、标记支付、取消、佣金状态、分配订单、分页。
4. 验收：每页与参考项目交互/字段一致，写操作请求载荷与旧项目一致。

### 阶段 2：服务器与订阅
1. 订阅管理：卡片/表格列表、新建/编辑、显示与续费开关、排序、删除。
2. 权限组管理、路由管理：列表、新建/编辑、删除、路由匹配/出站字段。
3. 节点管理：8 种协议动态表单、统计卡、筛选、显示开关、复制/删除、JSON 高级配置、拖拽/上下移排序并调用 `/server/manage/sort`。
4. 验收：8 种协议保存/更新载荷字段完整，排序请求格式为 `{ [endpoint]: { [id]: sort } }`。

### 阶段 3：设置与内容运营页
1. 系统配置 11 个 Tab（站点/安全/订阅/充值/工单/邀请&佣金/个性化/节点/邮件/Telegram/APP），按 Tab 独立保存与脏状态提示；邮件模板/主题模板加载、测试邮件、Telegram Webhook。
2. 支付配置：支付方式列表、动态表单、手续费、通知地址复制、开关、排序、删除。
3. 主题配置：前台主题列表、激活、按 `config.json` 动态表单渲染与保存（Base64 编码提交）。
4. 公告、工单（会话抽屉+回复/关闭）、优惠券（单张/批量 CSV）、礼品卡（单张/批量 CSV）、知识库（Markdown/HTML 编辑、预览、排序、分类）。
5. 队列监控：作业统计、队列工作量过滤 `default`、系统状态。
6. 验收：所有页面可通过 hash 路由访问，复杂表单与动态渲染无明显缺陷。

### 阶段 4：验证、部署与文档
1. 全量 `typecheck` + `build`，检查产物大小与路由按需加载。
2. 提供 `sync-runtime-config.mjs`、`deploy.mjs`（兼容参考项目参数），支持部署到面板 `public/admin-antd/`。
3. 冒烟验证：构建产物 `index.html`、`runtime-config.json`、主要路由与登录流程；如环境允许，用本机面板做代理联调（仅只读接口）。
4. 输出 `.claude/verification-report.md`，更新 `docs/PROGRESS.md` 与 `README.md`。

## 6. 风险与对策

| 风险 | 对策 |
| --- | --- |
| Ant Design 3 → 6 API 差异 | 全部使用 v6 组件写法，以 TypeScript 类型检查兜底；日期统一 dayjs |
| 无旧后台源码，字段语义需反推 | 以参考项目已有 API 文档、`src/api`、`src/types` 与 Vue 视图为事实源，逐页对照 |
| 动态表单（配置中心/节点/支付/主题）字段多 | 拆分可复用表单组件，按后端返回结构渲染，保持提交载荷与旧项目一致 |
| 认证与 403 处理遗漏 | HTTP 拦截器统一清除 token 并派发事件，路由守卫与登录页统一处理 |
| 部署路径/secure_path 变化 | 全部通过运行时配置注入，禁止硬编码 |
| 移动端体验 | 侧边栏改抽屉、表格 `scroll.x`、筛选用栅格自适应 |

## 7. 完成标准

- `npm run typecheck`、`npm run build` 无错误。
- 17 个页面全部实现并接入真实 API 契约。
- 部署产物可直接放到面板 `public/admin-antd/` 运行，且不影响默认后台。
- 进度记录、验证报告齐全，任何未验证项明确列出原因与补偿计划。
