# 管理后台设计系统规范

本规范用于统一管理面板的视觉与交互语言，后续新增页面、组件或样式时应优先复用这里的 token 与模式，而不是在页面内写一次性样式。

## 1. 设计原则

1. **克制用色**：品牌色只用于主操作、链接、选中态与关键数据；状态色只表达语义，不做装饰。
2. **单一操作入口**：表格行内操作统一收进 `⋯` 菜单，行内最多保留一个高对比动作。
3. **清晰层级**：顶栏页名 17px、卡片/区块标题 15px、正文 14px、辅助信息 12px。
4. **数字可对齐**：全站启用等宽数字，金额、流量、人数等数值列统一右对齐。
5. **同一类元素只有一种形态**：状态用 `StatusTag`，行操作用 `RowActions`，主操作用 primary 按钮。
6. **动效服务于反馈**：过渡时长 150ms/220ms，统一缓动曲线，并尊重 `prefers-reduced-motion`。

## 2. 设计 Token

所有颜色唯一来源：`src/theme/palette.ts`，渲染前同步为根节点 CSS 变量（`--v2-*`）并驱动 Ant Design `ConfigProvider` token。页面中禁止再写硬编码色值。

### 2.1 颜色

| 类别 | 亮色示例 | 用途 |
| --- | --- | --- |
| 品牌主色 | `#245b9e` | 主按钮、链接、选中导航、图表主色 |
| 页面底色 | `#f2f4f8` | 内容画布 |
| 侧栏底色 | `#f8fafc` | 侧栏分层 |
| 顶栏底色 | `#ffffff` | 顶部导航 |
| 卡片底色 | `#ffffff` | 卡片 / 内容块 |
| 边框 | `#e3e8ef` | 卡片、表格、分隔线 |
| 正文 | `rgba(15,23,42,0.90)` | 主要文字 |
| 次要文字 | `rgba(15,23,42,0.68)` | 表头、说明 |
| 辅助文字 | `rgba(15,23,42,0.58)` | 12px 辅助信息（对比度 ≥ 4.5:1） |
| success | `#15803d` / 背景 `#ecf7f0` | 正常、已完成、已发放 |
| warning | `#b45309` / 背景 `#fdf6e7` | 待处理、待支付、中级别 |
| danger | `#b42318` / 背景 `#fdeeee` | 封禁、高优先级、失败、删除 |
| info | `#245b9e` / 背景 `#edf3fa` | 已回复、发放中、启用 |
| neutral | `#56657a` / 背景 `#f1f4f8` | 已关闭、低优先级、普通标签 |
| 图形指示色 | 亮色 `#16a34a` / `#f59e0b` / `#ef4444` | 状态圆点等小面积图形，比文字语义色更鲜亮；圆点不加外圈描边 |

暗色模式成对定义在 `PALETTES.dark`，CSS 变量会自动切换，页面不需要判断明暗。

### 2.2 排版

- 字体栈：`FONT_FAMILY`（系统字体 + 中文黑体回退），同时作为 Ant Design 全局 `fontFamily`。
- 数字：`body { font-variant-numeric: tabular-nums; }`，数值列再叠加 `.v2-num-cell`。
- 顶栏页名：`.v2-container-title` 17px / 600；分组面包屑 `.v2-container-group` 12px。
- 卡片标题：Card 组件 token `headerFontSize: 15`；自定义 `.v2-block-title` 15px / 600。
- 指标数值：`.v2-metric-value` 26px / 600；`.v2-kpi-value` 20px / 600。
- 正文 14px，辅助信息 12px；避免在页面内新增 10/11/13/15/17px 等散落字号。

### 2.3 圆角、控件与阴影

| Token | 值 | 适用 |
| --- | --- | --- |
| `borderRadius` | 8px | 按钮、输入框、下拉框、菜单项 |
| `borderRadiusSM` | 6px | 标签、代码块 |
| `borderRadiusLG` | 12px | 卡片、内容块、弹窗 |
| 登录卡片 | 16px | `.v2-auth-card` |
| 状态标签 | 999px | `StatusTag` 胶囊 |
| `controlHeight` | 34px（large 40 / small 26） | 输入、选择、按钮 |
| `shadowCard` | 轻双层阴影（暗色无阴影） | 内容卡片 |
| `shadowPop` | 12px 32px 浮层阴影 | 抽屉侧栏、弹层 |

### 2.4 间距与动效

- 间距遵循 4/8 网格：8、12、16、20、24、32px；卡片内边距 20px，工具栏 12×16px。
- 动效变量：`--v2-duration-fast: 150ms`、`--v2-duration-base: 220ms`、`--v2-ease: cubic-bezier(0.2, 0, 0, 1)`。
- 页面切换使用 `.page-enter`，`prefers-reduced-motion` 下自动关闭。

## 3. 组件约定

### 3.1 状态标签 `StatusTag`

路径：`src/components/StatusTag.tsx`

```tsx
<StatusTag tone="success">正常</StatusTag>
<StatusTag tone="warning">待回复</StatusTag>
<StatusTag tone="danger">已封禁</StatusTag>
<StatusTag tone="info" dot={false}>管理员</StatusTag>
<StatusTag tone="neutral" plain dot={false}>员工</StatusTag>
```

- `tone`：`success | warning | danger | info | neutral`。
- 表示“正在进行/需要关注”的状态保留圆点（默认 `dot`）；级别、角色、分类等静态标签设置 `dot={false}`。
- 轻量角色/分类可使用 `plain`（去底色边框）。
- 不再直接使用 `<Tag color="green|red|blue">` 与 `<Badge status>` 表达业务状态。

状态映射约定：

| 场景 | 映射 |
| --- | --- |
| 用户状态 | 正常 `success`，已封禁 `danger` |
| 工单状态 | 待回复 `warning`，已回复 `success`，已关闭 `neutral` |
| 订单状态 | 待支付 `warning`，开通中 `info`，已完成 `success`，已取消/已折抵 `neutral` |
| 佣金状态 | 待确认 `warning`，发放中 `info`，已发放 `success`，已驳回 `neutral` |
| 工单级别 | 低 `neutral`，中 `warning`，高 `danger` |

### 3.2 行操作 `RowActions` / `RowTextActions`

路径：`src/components/RowActions.tsx`、`src/components/RowTextActions.tsx`

- 两个及以上操作时使用 `RowActions`：表格“操作”列宽度固定 68px，右对齐且 `fixed: 'right'`；菜单内“编辑/查看”在前，`divider` 分隔，删除/关闭等危险动作置底并 `danger: true`。
- 仅有一到两个操作（如「编辑 | 删除」「查看 | 关闭」）时使用 `RowTextActions` 平铺文字按钮，动作之间用 `.v2-action-sep` 竖线分隔，操作列宽 116px，避免每次点击展开下拉菜单；适用于支付配置、权限组、路由、订阅、优惠券、礼品卡、公告、知识库与工单管理。
- 删除确认沿用 `modal.confirm`，不再使用每行红色描边按钮。

### 3.3 按钮层级

- 每个页面工具栏只保留一个 primary 主操作（新建/添加）。
- 次要操作用 default 按钮；更多操作使用文字或 `⋯` 按钮；危险操作仅在菜单项或确认弹窗中出现。
- 表格内操作使用 `size="small"`，行内 pending 期间禁用对应控件并显示加载图标。

### 3.4 表格

- 表头使用中性浅底、无列分隔线（`headerSplitColor: transparent`）、次级文字色。
- 单元格内边距 10×16px；分页区统一 `margin: 12px 0; padding: 0 16px`。
- 所有数据列统一左对齐（含金额、流量、人数与时间），仅固定在右侧的「操作」列右对齐。
- 数值列加 `.v2-num-cell`，使用等宽数字保证纵向对齐。
- ID 列使用 `.v2-id-text`（等宽、辅助色）；订单号使用 `.v2-mono-link`。
- 日期统一由 `formatDate` 输出 `YYYY-MM-DD HH:mm` 或 `YYYY-MM-DD`；表单内部日期仍用 dayjs 控件。
- 金额统一由 `formatMoney` 读取站点货币符号，不在页面写 `¥`。
- 尽量避免在 1440px 宽度下让核心表格横向滚动；列宽需为单元格左右 padding 预留 32px。

### 3.5 表格工具与移动端

- 列表工具栏统一放置「表格设置」：支持标准 / 紧凑密度切换与列显隐，配置按页面保存在 `localStorage`（`v2-table-prefs:<page>`），不依赖后端。
- 全部列表页在 `< 768px` 使用移动端卡片列表（`useIsMobile` 统一判断），展示核心字段与主要操作；桌面端继续使用表格与「表格设置」，分页沿用服务端/本地分页参数。队列监控移动端使用队列卡片，窄屏表格保留 `scroll.x`。
- 卡片内栅格保持两列，长文本自动换行；开关、状态标签和操作控件不拉伸铺满单元格。
- 可点击表格行（如订单）支持键盘 `Tab` 聚焦与 `Enter / Space` 打开；拖拽排序（订阅、支付配置）同时提供上下移按钮。

### 3.6 卡片与指标

- 列表页：`.v2-block`（12px 圆角、轻阴影）包裹工具栏 + 表格。
- 指标卡：`.v2-metric-label` / `.v2-metric-icon` / `.v2-metric-value` / `.v2-metric-foot`。
- 涨跌值：`.v2-delta` + `success/danger/neutral`，不直接使用彩色 Tag。
- 四格汇总条：`.v2-block.v2-kpi-strip` + `.v2-kpi-cell`。
- 空状态统一使用 `TableEmpty`，提供说明文字与可选主操作。

### 3.7 壳层

- 侧栏：`--v2-bg-sidebar`，品牌区由 logo 或首字母品牌标 `.v2-brand-mark` + 站点名组成并整体居中；版本号在用户菜单中展示。
- 顶栏：分组名 `/` 页面名的面包屑层级；用户区为头像首字 + 显示名，完整邮箱在菜单内。
- 登录页：品牌标 + 站点名 + 副标题，卡片圆角 16px。
- 顶栏提供全局页面搜索入口（`Ctrl / ⌘ + K`），基于前端路由表匹配；断网时主内容顶部显示离线提示。

### 3.8 抽屉宽度

所有右侧抽屉统一使用 `useResponsiveDrawerSize(kind)`（`src/hooks/useResponsiveDrawerSize.ts`），不再写 `35%` 等百分比宽度：

| 内容类型 `kind` | < 768px | 768–1199px | 1200–1599px | ≥ 1600px |
| --- | --- | --- | --- | --- |
| `filter`（筛选条件） | 100% | 400px | 420px | 440px |
| `form`（用户/订阅/节点表单） | 100% | 480px | 520px | 560px |
| `detail`（工单详情等） | 100% | 480px | 520px | 560px |

- 桌面端使用固定像素宽度并在大屏封顶，避免 1920/2560 屏幕下被百分比拉得过宽。
- 小于 768px 自动全屏；新增抽屉先按内容类型选择 `kind`，保持宽度一致。

### 3.9 刷新与加载态

- **首次加载（无数据）**：列表使用 `TableSkeleton`，保留区块工具栏；表单/指标页使用 `Skeleton`。
- **已有数据刷新**：保留原内容不卸载，避免表单失焦和骨架闪烁；表格用 `Table loading` 遮罩，非表格面板用 `PanelBusy`（半透明遮罩 + Spin + `aria-busy`）。
- **刷新按钮**：统一使用 `RefreshButton`（`ReloadOutlined spin` + 禁用 + `aria-busy`），文案「刷新」；表单类页面可用「重新加载」。
- **手动刷新与缓存**：手动刷新必须绕过 60 秒字典缓存回源（`fetchPlans({ force: true })` / `fetchGroups({ force: true })` / `fetchRoutes({ force: true })`）；切页首屏可继续命中缓存即时展示。
- **后台轮询**：`usePolling` 任务回调接收触发来源（`initial | manual | auto | event`）；首屏/手动刷新可显示加载态，自动轮询与聚焦恢复静默更新，仅刷新数据与“上次更新/失败重试”提示，不闪遮罩。

## 4. 新页面自检清单

- [ ] 没有在页面中写死颜色、金额符号或日期格式。
- [ ] 状态使用 `StatusTag`，行操作使用 `RowActions`。
- [ ] 右侧抽屉使用 `useResponsiveDrawerSize(kind)`，禁止写百分比宽度。
- [ ] 工具栏只有一个 primary 主按钮。
- [ ] 数据列统一左对齐，仅操作列右对齐；数值列使用等宽数字。
- [ ] 表格在 1440px 宽度下布局完整；窄屏允许横向滚动且操作列固定。
- [ ] 空状态使用 `TableEmpty`；首屏无数据用 `TableSkeleton` 或 `Skeleton`，刷新用表格 loading 或 `PanelBusy`。
- [ ] 刷新按钮使用 `RefreshButton`；手动刷新强制回源，后台轮询静默更新。
- [ ] 移动端（390px）无页面级横向溢出。
- [ ] 深浅色切换后对比度与语义色正常。
- [ ] 通过 `npm run typecheck`、`npx antd lint src --format json`、`npm run build`。
