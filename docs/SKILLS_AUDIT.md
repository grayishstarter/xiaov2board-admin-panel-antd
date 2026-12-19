# 前端项目 Skills 审计报告

- 审计时间：2026-12-19
- 项目：`/path/to/admin-panel`
- 技术栈：React 19.3.1、Vite 8.4.4、TypeScript 5.9、Ant Design 6.7.4、React Router 7.18.8、ECharts 6.1.0
- 依据 Skill：`ant-design`、`antd`、`vercel-react-best-practices`、`vercel-composition-patterns`、`web-design-guidelines`、`vite`、`react-router`、`react-router-declarative-mode`
- 说明：本报告只做审计，未修改业务代码。

## 1. 总体结论

| 项目 | 结果 |
| --- | --- |
| 类型检查 / 构建 | ✅ 通过 |
| Ant Design CLI `doctor` | ✅ 14 项全部 pass（版本、React 兼容、无重复依赖） |
| Ant Design CLI `lint` | ⚠️ 18 条 deprecated（0 a11y / 0 usage / 0 performance） |
| 路由模式 | ✅ `HashRouter` + `<Routes>/<Route>`，符合声明式模式 |
| 代码分割 | ✅ 16 个页面路由全部 `lazy()`，ECharts 仅随仪表盘加载 |
| 主要改进空间 | 构建分包策略、超长页面拆分、无障碍/键盘操作、URL 状态同步、旧 API 迁移、大型表单重渲染 |

优先级说明：**P1 高**（性能/正确性/一致性明显受益）、**P2 中**（可维护性与体验）、**P3 低**（细节规范）。

---

## 2. P1 高优先级

### 2.1 分包策略把整个 antd 打进首屏预加载 chunk（性能，影响最大）

**证据**
- `vite.config.ts:38` 仍使用 `rollupOptions`，`:40` 使用 `manualChunks` 函数；Vite 8 已迁移到 Rolldown，`build.rollupOptions` 是兼容别名，`manualChunks` 函数形式已 deprecated（见 `vite/references/rolldown-migration.md`）。
- `vite.config.ts:44-45` 把所有 `antd`、`@ant-design`、`@rc-component` 强行合并为一个 `antd` chunk。
- 实际产物：`antd-*.js` 约 **1.3 MB（gzip 411 KB）**；`dist/index.html` 中对该 chunk 有 `modulepreload`。因为登录页/壳层静态依赖 antd，导致所有懒加载页面才用的 Table、DatePicker、Modal 等也被首屏一起预加载，路由级懒加载的收益被抵消。
- `vite.config.ts:37` 把 `chunkSizeWarningLimit` 调到 1800，正好掩盖了 1.3 MB 的警告。

**建议**
1. 改用 `build.rolldownOptions`；按 Rolldown 的 `output.advancedChunks` / `codeSplitting` 精确分组（至少只拆 `react` 运行时与图表）。
2. 去掉粗粒度的 `antd` / `@rc-component` 全量手工分组，让 Rolldown 按动态导入边界生成 chunk；或只对 `@ant-design/icons`、Table/Form/DatePicker 等重组件做更细分组。
3. 把 `chunkSizeWarningLimit` 调回默认值附近，重新构建后以 `dist/index.html` 是否还预加载 antd 大块为准验收。
4. 验收指标：非仪表盘页面首屏不再下载 `charts` 与完整 antd；总首屏 gzip 明显下降。

### 2.2 系统配置页每次输入都会重建 11 个 Tab 的全部 JSX

**证据**
- `src/pages/SystemConfigPage.tsx:705` `renderTab(key)` 生成全部 React 元素；`:1052-1092` `const tabs = TABS.map(...)` 每次渲染都对 11 个 Tab 调用 `renderTab`。
- `:546-553` 同时挂了 8 个 `Form.useWatch`；任一受控字段输入都会触发组件重渲染，从而重建全部 Tab 元素并重渲染整棵 1131 行组件。
- 该文件单文件 1131 行，同时承担页面状态、保存逻辑和 11 个表单区块。

**建议**
- 将 11 个 Tab 拆成独立子组件（`SiteTab`、`SafeTab` 等），每个子组件只订阅自己需要的 watch；`tabs` 用 `useMemo` 或组件引用稳定化。
- 或采用配置 schema 驱动渲染，Tab 内容仅渲染当前激活项。
- 把 `hydrateForm` / `buildPayload` 抽到 `src/lib/system-config.ts`，页面组件只保留交互状态。

### 2.3 工单页筛选与详情缺少请求竞态保护

**证据**
- `src/pages/TicketsPage.tsx:60-100` `load()` 没有请求序号或 `AbortController`；状态 Tab、回复状态筛选与 300ms 邮箱防抖可能并发发请求，后返回的旧响应会覆盖新筛选结果。
- `src/pages/TicketsPage.tsx:115-125` `loadDetail` 与 `:143` 的 5 秒轮询、回复后的刷新并发时也可能用旧详情覆盖新详情；快速切换工单时无保护。
- 对照：`UsersPage.tsx:157/176`、`OrdersPage.tsx:106/154` 已用 `requestSeq` 处理，工单页未统一。

**建议**
- 给 `load` 与 `loadDetail` 增加与 Users/Orders 相同的 `requestSeq` 忽略旧响应，或使用 `AbortController` 并在卸载/切换时取消。
- 其他页面（`NodesPage`、`PaymentConfigPage`、`ThemeConfigPage`、`DashboardPage`）也建议统一请求取消/忽略策略，避免卸载后回写状态。

### 2.4 筛选、分页、Tab 状态没有写入 URL

**证据**
- Web Interface Guidelines（`web-design-guidelines`）：URL 应反映 filters、tabs、pagination、expanded panels，支持刷新/分享/后退。
- 目前只有 Users（`UsersPage.tsx:127` 仅初始化 `q` / `inviteUserId`）、Orders（`OrdersPage.tsx:82` 仅 `commissionPending` / `userId`）和 Login 使用 `useSearchParams`。
- Users 的搜索/状态/套餐/排序/分页（`:137-155`）、Orders 的状态/筛选/分页、Tickets 的状态与回复筛选、Coupons/Giftcards 分页、SystemConfig 当前 Tab 全部为本地 `useState`，刷新、复制链接或浏览器后退都会丢失。

**建议**
- 至少让列表页的 `page/pageSize/filters/sort`、Tickets 的 `status/reply_status/email`、SystemConfig 的 `tab` 与 query 双向同步（`useSearchParams`）。
- 同步时使用 `replace: true` 避免每次筛选都污染历史栈；只监听 query 变化驱动请求，以查询参数作为唯一数据源。

---

## 3. P2 中优先级

### 3.1 Ant Design 6 已废弃 API 18 处（`antd lint` 结果）

| 位置 | 废弃项 | 替代 |
| --- | --- | --- |
| `src/App.tsx:61` | `Spin tip` | `description` |
| `src/pages/DashboardPage.tsx:171,180,742` | `Space direction` | `orientation` |
| `src/pages/DashboardPage.tsx:681`、`LoginPage.tsx:234,332`、`PaymentConfigPage.tsx:511` | `Alert message` | `title` |
| `src/pages/NodesPage.tsx:285`、`OrdersPage.tsx:706`、`TicketsPage.tsx:336`、`UsersPage.tsx:973` | `Drawer width` | `size`（或 token 宽度） |
| `src/pages/SystemConfigPage.tsx:434,469` | `Input/InputNumber addonAfter` | `Space.Compact` |
| `src/pages/SystemConfigPage.tsx:850,860` | `Input addonBefore` | `Space.Compact` |
| `src/pages/UsersPage.tsx:986,1059` | `Space direction` | `orientation` |

**建议**：统一迁移，并用 `antd lint ./src --format json` 验证 0 条 deprecated；修改后按 `ant-design` skill 要求再跑一次 `antd info <Component> --format json` 确认新 API 用法。

### 3.2 全局覆盖 `.ant-*` 内部类名（违反 Ant Design skill 约定）

**证据**
- `src/styles.css` 中有 **17 处** `.ant-*` 选择器覆盖：`518,524,534,541,752,753,754,755,759,799,803,808,814,818,824,829,882`。
- 包括登录输入框高度、setting-control 宽度、全局 btn/modal/tabs/table 样式。`ant-design` skill 明确要求：主题优先级为全局 token → 组件 token → 语义 `classNames`/`styles`，不要依赖内部 `.ant-*` DOM。
- 这已经导致过登录页输入框高度不一致的补丁式修复（`:518-539`）。

**建议**
- 能映射为 token 的：`ConfigProvider.components`（Button/Modal/Tabs/Input 等）统一设置圆角、高度、内边距。
- 必须自定义的部分使用 antd 6 提供的 `classNames` / `styles` 语义插槽（如 Modal 的 `styles.header/body/footer`、Tabs 的 `classNames.nav`），不要写 `.ant-modal-header`、`.v2-block > .ant-tabs > ...`。
- `v2-auth-card .ant-input` 的高度统一改由 `Form`/`Input` 的 `size` + token 或 wrapper 语义类控制。

### 3.3 超长页面组件，建议拆分与收敛状态

| 文件 | 行数 | 主要问题 |
| --- | --- | --- |
| `src/pages/NodesPage.tsx` | 1429 | 页面 + `NodeFormDrawer`（`:134` 起）同文件；10 个 props；表单一套本地 state |
| `src/pages/UsersPage.tsx` | 1409 | 42 处 `useState`/`useCallback`/列定义聚集；筛选、详情、编辑、流量、邮件、分配订单全部耦合；`columns` 在 `:671` 每次渲染重建 |
| `src/pages/SystemConfigPage.tsx` | 1131 | 11 个 Tab 与保存逻辑同文件（见 2.2） |
| `src/pages/OrdersPage.tsx` | 927 | 详情、分配订单、筛选、列定义同文件；`columns` 在 `:405` 每次渲染重建 |
| `src/pages/DashboardPage.tsx` | 866 | `StatCard`（`:103`）、`RankList`（`:146`）与数据聚合同文件 |

**建议（`vercel-composition-patterns`）**
- 按职责拆：`useUsersList` / `useUserFilters` hooks + `UserFilters`、`UserEditModal`、`UserDetailDrawer`、`UserTrafficModal`、`AssignOrderModal` 子组件。
- `CouponsPage.tsx:62` 的 `CouponModal` 与 `GiftcardsPage.tsx:88` 的 `GiftcardModal` 使用 `batch` 布尔 prop 切换三套行为（create/edit/batch），建议改为显式 `mode: 'create' | 'edit' | 'batch'` 或拆批量组件（避免 boolean prop proliferation）。
- `columns` 用 `useMemo` 或抽到模块级工厂，减少输入筛选时的表格重渲染。
- 控制台有 11 处 `// eslint-disable-next-line react-hooks/exhaustive-deps`（`DashboardPage.tsx:451,590`、`GiftcardsPage.tsx:320`、`CouponsPage.tsx:311`、`NodesPage.tsx:165`、`OrdersPage.tsx:236`、`TicketsPage.tsx:98`、`UsersPage.tsx:262,276`、`LoginPage.tsx:58`、`App.tsx:55`），其中 Dashboard 的 `stats` 依赖数组漏掉了 `dayIncome/lastMonthIncome/...` 等派生值；建议补依赖或提取为纯函数/派生值，并接入 ESLint 让规则真正生效（当前项目未配置 ESLint，项目里的 eslint 注释只是死注释）。

### 3.4 跨页面重复拉取相同基础数据，缺少缓存/去重

**证据**
- `UsersPage.tsx:238-239` 每次进入都请求 plans + groups；
- `PlansPage.tsx:78,89` 每次进入都请求 plans + groups；
- `NodesPage.tsx:821-825` 每次进入请求 nodes + groups + routes；
- `SystemConfigPage.tsx:560,583` 请求配置 + plans；`PaymentConfigPage.tsx` 每次进入请求 payments + methods；
- `DashboardPage.tsx:216` `fetchUserTotal()` 额外请求 `/user/fetch?pageSize=10` 只为拿 `total`。

**建议**
- 引入 TanStack Query / SWR，或做一个轻量的 `useResource` 模块级缓存 + 去重（带失效时间/手动 invalidate），至少在 plans/groups/routes/theme templates 这类低频字典数据上共享缓存。
- 写操作（保存/删除/排序）成功后只失效对应资源，而不是整页重新加载。

### 3.5 无障碍 / Web Interface Guidelines（按文件汇总）

```text
## src/pages/UsersPage.tsx
:948 - <tr> 整行 onClick 打开详情，无 tabIndex/role/onKeyDown，键盘不可达；OrdersPage.tsx:685、NodesPage.tsx:1393 同样
:840,851,... - 工具条筛选 Input/Select 仅 placeholder，无 <label>/aria-label（OrdersPage.tsx:570,630,633,636 同样）

## src/pages/LoginPage.tsx
:212,223 - 邮箱/密码 Form.Item 无 label/aria-label，仅 placeholder；:188 logo <img> 无 width/height
:206 - 登录页未设置 document.title（只有 AppLayout.tsx:30 更新，登录页停留在静态标题）

## src/pages/KnowledgePage.tsx
:485 - 分类快速选择用 <Tag onClick>，非 button，无键盘操作
:567 - 正文编辑区有 id="knowledge-body"，外部“内容”不是 <label htmlFor>，缺程序化关联
:405-425 - 表格拖拽 handle 仅是 draggable，依赖拖拽；上下移按钮是好的键盘替代，但 handle 本身不可聚焦

## src/pages/PlansPage.tsx
:289 - 仅支持拖拽排序（draggable span），无上移/下移或键盘替代；PaymentConfigPage.tsx:376 行拖拽同样无键盘替代（对照 NodesPage.tsx:1287-1296 有上下按钮）

## src/pages/SystemConfigPage.tsx
:387,407,434,... - SettingRow 自定义两列布局中 Form.Item 使用 noStyle，左侧标题是 div，不与右侧控件关联；应补 aria-label/htmlFor

## src/layout/AppLayout.tsx
:99 - 遮罩层用 <div onClick>，建议 button 或至少 role="presentation" 并保留 Esc 关闭；:30 标题用 div，无 <h1>
## src/components/PageHeader.tsx
:14 - 使用 Typography.Title level={4}（h4），页面缺少 h1/h2 层级，标题层级跳跃

## src/styles.css
:833 - .page-enter 动画，全项目无 prefers-reduced-motion 降级
:882 - .ant-table-tbody > tr 可点击样式，但对应行无键盘可达性
## scripts/replace-default-admin.mjs
:167 - 生成的 viewport 含 maximum-scale=1,minimum-scale=1,user-scalable=no，禁用了用户缩放（Web 指南明确反模式）
## index.html
:1-7 - 缺 <meta name="theme-color"> 和 description；静态 title 不随站点配置更新
```

**建议**
- 可点击表格行：在首列提供明确 `<Button type="link">`/`<a>` 入口，或给 `onRow` 加 `tabIndex={0}`、`role="button"`、`onKeyDown` 处理 Enter/Space。
- 拖拽排序保留上下移按钮作为键盘/触屏兜底（Plans、Payment 需要补）。
- 表单控件统一建立 label 关联；批量替换 `placeholder` 为 `placeholder` + `aria-label` 或 Form.Item `label`。
- 加 `@media (prefers-reduced-motion: reduce) { .page-enter { animation: none; } * { scroll-behavior: auto; } }`。
- 移除替换模板里的 `maximum-scale/minimum-scale/user-scalable=no`。
- 补齐 heading 层级与 skip link（`<a href="#main-container">跳到主内容</a>`）。

### 3.6 货币显示硬编码 `¥`，与站点配置不一致

**证据**
- `src/lib/format.ts:22-29` `formatMoney` 固定返回 `¥${text}`，`toLocaleString('zh-CN')`；
- 站点配置有 `currency_symbol`（`DashboardPage.tsx` 读取了 site.currency_symbol 并单独处理），但其余页面沿用 `formatMoney`。如果站点使用 USD 等货币，除仪表盘外界面仍显示 `¥`。

**建议**
- 用运行时/站点配置的 `currency_symbol` 统一注入或让 `formatMoney` 接受 symbol 参数；用 `Intl.NumberFormat` 做金额格式化，避免 `zh-CN` 和 `¥` 分散硬编码。

### 3.7 其他细节规范

- `src/pages/LoginPage.tsx:188` logo 无宽高；所有 `<img>` 补 `width/height` 防 CLS。
- 多数输入框 `placeholder` 未以省略号 `…` 结尾（Web 指南文案规范，可统一批量处理）。
- `LoginPage.tsx` 表单中的验证错误由 `Form` 负责，但 `autoComplete` 之外建议给验证码输入 `autoComplete="one-time-code"` / `name`，邮箱搜索输入 `spellCheck={false}`。
- `index.html` 缺少 `meta name="theme-color"`；暗色模式切换时同步更新。

---

## 4. P3 低优先级 / 规范化

1. **React 19 `use()`**：`AuthContext.tsx:142`、`ThemeContext.tsx:54` 使用 `useContext()`；React 19 skill 建议用 `use(Context)`，且可条件调用。可随重构顺手替换。
2. **React Router v7 包清理**：`package.json:27` 依赖 `react-router-dom@7.18.8`，它只是 `react-router` 的再导出（`node_modules/react-router-dom/package.json` 仅依赖 `react-router`）；各页面统一改为从 `react-router` 导入（与 `react-router` skill 文档一致），减少一层包装依赖。
3. **懒加载错误边界**：`App.tsx` 的 `lazyPage` 只包了 `Suspense`，没有 ErrorBoundary；chunk 加载失败（网络/发版后旧 hash 失效）会白屏，建议加一个 ErrorBoundary + 重试/刷新入口。
4. **`main.tsx` 阻塞首屏**：`await loadRuntimeConfig()` 在独立部署模式下会先等 `runtime-config.json` 再挂载；可先渲染加载态/壳层，或把配置内联进 HTML 避免白屏窗口。
5. **`use()` / `react-router` 相关导入路径与 lint 注释**：项目没有 ESLint 配置，`eslint-disable` 注释不会产生约束；建议接入 `oxlint` 或 ESLint，并把 hooks 规则真正跑起来。
6. **知识库/公告/订阅列表无分页**：`KnowledgePage` 表格 `pagination={false}`、`NoticesPage`、`PlansPage` 在数据量大时一次渲染全部行；超过 50 行建议加分页或 `content-visibility: auto`。

---

## 5. 做得好的地方（保持）

- `antd doctor` 14 项全部 pass：antd 6.7.4 / React 19.3.1 兼容、无重复 antd/dayjs/cssinjs。
- 全局只用一个根 `ConfigProvider` + `AntdApp`，暗色模式使用 `theme.darkAlgorithm`，符合 Ant Design 主题基线。
- 16 个业务页面路由全部 `lazy()`，ECharts 通过 `echarts/core` 按需注册且仅随仪表盘加载。
- Users/Orders 已用 `requestSeq` 处理过期响应；Queue 轮询已修复为基于 `loadingRef` 的稳定 3 秒周期并暂停于隐藏页。
- `Dashboard`、`Queue` 等大量使用 `Promise.allSettled/Promise.all` 并行拉取，避免瀑布请求。
- `Table` 全部提供稳定 `rowKey`，无数组索引 key；长文本普遍有 ellipsis/maxWidth 处理。
- 危险操作均有 `Modal.confirm` 二次确认；软键盘/移动端抽屉与表格横向滚动已处理。

## 6. 建议修复顺序

1. **先做 2.1（Vite 分包）**：收益最大、风险低，一次构建即可用产物对比验证。
2. **再做 3.1（18 处 deprecated）**：机械替换，`antd lint` 可直接验收。
3. **接着做 2.2（SystemConfig 拆分）与 3.2（去掉 `.ant-*` 全局覆盖）**：改善后续维护和主题一致性。
4. **并行做 2.3/2.4（请求竞态 + URL 状态）与 3.5（a11y 基础项）**：提升可靠性与可用性。
5. 最后按 3.3/3.4 做组件结构重构与数据缓存，按 4 做低优先级规范化。

---

## 7. 修复记录（2026-12-19 17:10）

- ✅ 2.1 Vite Rolldown 自动分包，移除全量 antd manualChunks（首屏 JS gzip 288KB）
- ✅ 2.2 SystemConfigPage 拆分 + markDirty 优化 + Tab URL 同步
- ✅ 2.3 TicketsPage 请求序号/轮询保护
- ✅ 2.4 Users/Orders/Tickets/Coupons/Giftcards URL 状态同步，SystemConfig Tab 同步
- ✅ 3.1 18 处 deprecated API 迁移完成（antd lint 0）
- ✅ 3.2 styles.css 中 `.ant-*` 覆盖清零（17 → 0）
- ✅ 3.5 基础 a11y：登录表单/筛选 aria-label、登录页标题、logo 尺寸、表格首列键盘入口、Plans/Payment 上移下移、遮罩 button、分类 button、skip link、h1/h2、reduced-motion、viewport 去掉 user-scalable=no、meta theme-color
- ✅ P3：React 19 `use()`、移除 react-router-dom、
- ⏳ 未做：3.3 其余超长页面（Users/Nodes/Orders/Dashboard）拆分与缓存、3.4 缓存/去重、3.6 currency_symbol 全局化、Playwright 浏览器回归；Vite 构建仍有 >500KB chunk warning（Dashboard/echarts 约 627KB、入口约 880KB，可按需再做图表延迟加载）。
