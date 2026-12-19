# 直接覆盖原版 JS/CSS 替换后台教程（生产无需 npm）

> 目标：不改原版 `resources/views/admin.blade.php`，直接覆盖原版后台静态资源 `public/assets/admin/` 下的 JS/CSS，让原后台地址显示新的 Ant Design 6.7.4 管理后台。
> 适用场景：生产环境没有 npm / Node，且希望部署流程尽量简单。
> 示例面板目录：`/www/wwwroot/your-panel`

## 1. 原理与改动范围

原版 `admin.blade.php` 固定加载：

```html
<link rel="stylesheet" href="/assets/admin/components.chunk.css?v={{$version}}">
<link rel="stylesheet" href="/assets/admin/umi.css?v={{$version}}">
...
<script src="/assets/admin/vendors.async.js?v={{$version}}"></script>
<script src="/assets/admin/components.async.js?v={{$version}}"></script>
<script src="/assets/admin/umi.js?v={{$version}}"></script>
```

本方案直接覆盖以下 5 个文件：

| 文件 | 替换内容 |
| --- | --- |
| `public/assets/admin/umi.js` | 打包后的单文件 IIFE 前端应用（React + AntD 6） |
| `public/assets/admin/umi.css` | 新后台全部样式（reset + 自定义样式） |
| `public/assets/admin/vendors.async.js` | 空文件（避免继续加载原版代码） |
| `public/assets/admin/components.async.js` | 空文件 |
| `public/assets/admin/components.chunk.css` | 空文件 |

保持不变：

- `resources/views/admin.blade.php`（原版 Blade 完全不动）
- `window.settings` 注入（原版 Blade 已包含 `title`、`version`、`logo`、`background_url`、`secure_path`、主题配置，新后台直接读取）
- `public/assets/admin/favicon.ico`、`static/`、`theme/` 等其它原版文件
- 后端路由、数据库、`config/v2board.php`、前台主题 `public/theme/`

### 注意事项

- 单文件 IIFE 会把原版路由懒加载代码合并进 `umi.js`，体积约 2.8MB（gzip 约 916KB），换来的是零 Blade 改动、零 npm 部署；
- 原版 Blade 的缓存参数是 `?v={{$version}}`，如果浏览器或 CDN 强缓存旧 `umi.js`，需要强制刷新/清 CDN，或在面板升级 `app.version` 使 `$version` 变化；
- 新后台首屏和登录逻辑会被打包在 `umi.js` 中，执行时读取原版 Blade 注入的 `window.settings`。

## 2. 本地构建打包（需要 npm）

在生产环境之外、有 Node.js 的本地机器执行：

```bash
cd /path/to/admin-panel
npm install
npm run typecheck
npm run pack:legacy
```

`npm run pack:legacy` 会使用 `vite.config.legacy.ts` 构建单文件 IIFE 产物，并生成：

```text
release-legacy/
├── admin/
│   ├── umi.js
│   ├── umi.css
│   ├── vendors.async.js       # 空占位
│   ├── components.async.js    # 空占位
│   └── components.chunk.css   # 空占位
├── install.php                # 生产安装/更新脚本（无需 npm）
└── admin-direct.tar.gz        # 上传到生产的发布包
```

将 `release-legacy/admin-direct.tar.gz` 上传到生产服务器，例如 `/tmp/admin-direct.tar.gz`。

## 3. 生产首次替换（无需 npm）

### 3.1 解压发布包

```bash
rm -rf /tmp/admin-direct
mkdir -p /tmp/admin-direct
tar -xzf /tmp/admin-direct.tar.gz -C /tmp/admin-direct
```

解压后的目录应包含：

```text
/tmp/admin-direct/
├── admin/
└── install.php
```

### 3.2 执行安装脚本（推荐）

```bash
php /tmp/admin-direct/install.php /www/wwwroot/your-panel
```

安装脚本会自动完成：

1. 如果当前 Blade 仍是之前“替换版 Blade”方案，自动从 `storage/app/admin-antd-backup/` 恢复原版 `admin.blade.php`，并清理旧的 `public/assets/admin-replacement*` 目录；
2. 首次直接覆盖前，把原版 5 个静态文件备份到：
   `storage/app/admin-direct-backup/<时间戳>/`
   并写入 `LATEST`；
3. 逐文件原子替换 `public/assets/admin/` 下的 5 个文件；
4. 同步属主权限（通常为 `www:www`）；
5. 仅在 Blade 被还原时执行 `php artisan view:clear`。

成功后输出类似：

```text
→ 已备份原版静态资源：/www/wwwroot/your-panel/storage/app/admin-direct-backup/<时间戳>
✓ 已覆盖原版后台静态资源：/www/wwwroot/your-panel/public/assets/admin
✓ 原版后台资源直接覆盖完成
```

### 3.3 手动替换（没有 PHP CLI 时）

```bash
PANEL=/www/wwwroot/your-panel
RELEASE=/tmp/admin-direct
STAMP=$(date +%Y%m%d%H%M%S)

# 1. 首次部署前备份原版资源
mkdir -p "$PANEL/storage/app/admin-direct-backup/$STAMP"
cp "$PANEL/public/assets/admin/umi.js" \
   "$PANEL/public/assets/admin/umi.css" \
   "$PANEL/public/assets/admin/vendors.async.js" \
   "$PANEL/public/assets/admin/components.async.js" \
   "$PANEL/public/assets/admin/components.chunk.css" \
   "$PANEL/storage/app/admin-direct-backup/$STAMP/"
echo "$STAMP" > "$PANEL/storage/app/admin-direct-backup/LATEST"

# 2. 覆盖原版资源
cp "$RELEASE/admin/umi.js" "$PANEL/public/assets/admin/umi.js"
cp "$RELEASE/admin/umi.css" "$PANEL/public/assets/admin/umi.css"
cp "$RELEASE/admin/vendors.async.js" "$PANEL/public/assets/admin/vendors.async.js"
cp "$RELEASE/admin/components.async.js" "$PANEL/public/assets/admin/components.async.js"
cp "$RELEASE/admin/components.chunk.css" "$PANEL/public/assets/admin/components.chunk.css"

# 3. 文件权限
chown www:www "$PANEL/public/assets/admin/umi.js" \
              "$PANEL/public/assets/admin/umi.css" \
              "$PANEL/public/assets/admin/vendors.async.js" \
              "$PANEL/public/assets/admin/components.async.js" \
              "$PANEL/public/assets/admin/components.chunk.css"
```

> 如果当前 Blade 仍是之前替换版（含 `xiaov2board-admin-antd-replacement` 标记），需要先从 `storage/app/admin-antd-backup/<LATEST>/admin.blade.php` 还原原版 Blade，再执行上面的覆盖。

## 4. 后续更新

### 4.1 本地重新打包

```bash
cd /path/to/admin-panel
npm run pack:legacy
```

### 4.2 生产更新

上传新的 `admin-direct.tar.gz` 后：

```bash
rm -rf /tmp/admin-direct
mkdir -p /tmp/admin-direct
tar -xzf /tmp/admin-direct.tar.gz -C /tmp/admin-direct
php /tmp/admin-direct/install.php /www/wwwroot/your-panel
```

后续更新不会重复备份原版资源（`umi.js` 内已带替换标记），也不需要重写 Blade 或清理视图缓存。

## 5. 验证

1. 原版 Blade 应保持原样，引用未改变：

   ```bash
   grep -n "umi.js\|components.async.js" \
     /www/wwwroot/your-panel/resources/views/admin.blade.php
   ```

2. 静态资源可访问且为替换版（`umi.js` 开头含替换标记）：

   ```bash
   head -c 80 /www/wwwroot/your-panel/public/assets/admin/umi.js
   curl -sI https://<域名>/assets/admin/umi.js | head -1
   curl -sI https://<域名>/assets/admin/umi.css | head -1
   ```

3. 浏览器打开原后台地址并强制刷新一次：

   ```text
   https://<域名>/<secure_path>
   ```

   本机示例：`https://panel.example.com/<secure_path>`

4. 预期看到新的 Ant Design 6 登录页/后台界面，原有菜单、登录态与 API 请求路径不变。

## 6. 回滚到原版

### 使用直接覆盖备份回滚

```bash
PANEL=/www/wwwroot/your-panel
STAMP=$(cat "$PANEL/storage/app/admin-direct-backup/LATEST")

cp "$PANEL/storage/app/admin-direct-backup/$STAMP/umi.js" \
   "$PANEL/storage/app/admin-direct-backup/$STAMP/umi.css" \
   "$PANEL/storage/app/admin-direct-backup/$STAMP/vendors.async.js" \
   "$PANEL/storage/app/admin-direct-backup/$STAMP/components.async.js" \
   "$PANEL/storage/app/admin-direct-backup/$STAMP/components.chunk.css" \
   "$PANEL/public/assets/admin/"

chown www:www "$PANEL/public/assets/admin/"*
```

如使用过旧的 Blade 替换版，还需按 [`docs/RESTORE_DEFAULT_ADMIN.md`](./RESTORE_DEFAULT_ADMIN.md) 还原原版 Blade 并清理 `admin-replacement*` 目录。

### 若面板是 Git 仓库

原版 `public/assets/admin/` 若被 Git 跟踪，也可直接恢复：

```bash
cd /www/wwwroot/your-panel
git checkout -- public/assets/admin/umi.js \
                public/assets/admin/umi.css \
                public/assets/admin/vendors.async.js \
                public/assets/admin/components.async.js \
                public/assets/admin/components.chunk.css \
                resources/views/admin.blade.php
php artisan view:clear
```

> 也可先用备份文件方式恢复；确认原版稳定后，`storage/app/admin-direct-backup/` 可按需删除。

## 7. 常见问题

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 刷新后仍是旧界面 | 浏览器/CDN 缓存旧的 `umi.js?v=版本号` | 强刷（Ctrl+Shift+R）；清理 CDN 缓存；必要时修改 `app.version` 配置提升 `?v=` 版本号 |
| 页面白屏 / 控制台报语法错误 | 使用了旧的 `pack:admin` 产物或发布包不完整 | 使用 `npm run pack:legacy` 生成的 `release-legacy/admin-direct.tar.gz`；确认 `umi.js` 开头有替换标记 |
| 后台仍是之前替换版报错页面 | 当前 Blade 还是替换版模板 | 执行 `php install.php <面板目录>` 会自动尝试从 `admin-antd-backup` 恢复原版 Blade；无备份时手动按恢复文档处理 |
| 覆盖后接口 403 | 登录态失效或账号不是管理员 | 重新使用管理员账号登录；检查 `localStorage["authorization"]` |
| 权限报错 | 文件属主不是 `www:www` | 手动 `chown www:www public/assets/admin/*` |
| 回滚后显示原版 | — | 按第 6 节恢复原版 5 个静态文件（以及原版 Blade，如曾替换过） |
