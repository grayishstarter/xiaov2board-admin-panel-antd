# 恢复原版后台主题步骤

> 适用场景：已通过 `scripts/replace-default-admin.mjs` 将原后台入口替换为 Ant Design 6.7.4 后台，现在需要恢复为原版 Umi / Ant Design 3 后台。
> 恢复不会影响数据库、配置文件、接口与前台主题；原版静态资源 `public/assets/admin/` 在替换过程中从未被改动。

## 1. 恢复内容说明

| 文件/目录 | 恢复动作 |
| --- | --- |
| `resources/views/admin.blade.php` | 用备份文件覆盖还原原版模板 |
| `public/assets/admin-replacement/`（或自定义 `--dir` 目录） | 删除替换主题静态资源 |
| `public/assets/admin-replacement.new` / `admin-replacement.bak-*` | 清理残留临时目录与替换版旧备份 |
| `public/assets/admin/` | 原版资源保持原样，无需处理 |
| `storage/framework/views/` | 执行 `php artisan view:clear` 清理编译后的 Blade 缓存 |
| `storage/app/admin-antd-backup/` | 备份保留，便于审计或再次恢复（可手动删除） |

## 2. 一键恢复（推荐）

```bash
cd /path/to/admin-panel
node scripts/restore-default-admin.mjs --panel /www/wwwroot/your-panel
```

或使用 npm 脚本：

```bash
npm run restore:admin -- --panel /www/wwwroot/your-panel
```

可选参数：

| 参数 | 说明 |
| --- | --- |
| `--panel <目录>` | 面板根目录，默认 `/www/wwwroot/your-panel` |
| `--backup <时间戳>` | 指定备份时间戳；不传则读取 `storage/app/admin-antd-backup/LATEST` |
| `--keep-assets` | 只还原原版模板，保留 `public/assets/admin-replacement/` 目录 |
| `--skip-view-clear` | 跳过 `php artisan view:clear` |

脚本执行流程：

1. 读取 `storage/app/admin-antd-backup/LATEST` 找到原版备份时间戳；
2. 将 `storage/app/admin-antd-backup/<时间戳>/admin.blade.php` 复制回 `resources/views/admin.blade.php`，并尽量恢复原文件权限与属主；
3. 根据备份的 `meta.json` 删除 `public/assets/<dir>/` 及该主题的临时/旧备份目录（`--keep-assets` 可跳过）；
4. 清理 Laravel 视图缓存。

成功输出类似：

```text
✓ 已还原原版后台模板：/www/wwwroot/your-panel/resources/views/admin.blade.php
✓ 已删除替换主题资源：/www/wwwroot/your-panel/public/assets/admin-replacement
✓ 已清理替换版旧资源：admin-replacement.bak-<时间戳>
✓ 原版后台已恢复
```

> 重复替换过多次也只会使用首次替换时备份的原版模板，不会把替换版误当原版还原。

## 3. 验证恢复结果

1. 查看模板已恢复为原版引用：
   ```bash
   grep -n "umi.js\|components.async.js\|xiaov2board-admin-antd-replacement" \
     /www/wwwroot/your-panel/resources/views/admin.blade.php
   ```
   预期只看到 `umi.js`、`components.async.js` 等原版引用，**没有** `xiaov2board-admin-antd-replacement` 标记。
2. 如面板是 Git 仓库，可确认文件与仓库一致：
   ```bash
   cd /www/wwwroot/your-panel
   git status -- resources/views/admin.blade.php
   git diff -- resources/views/admin.blade.php
   ```
   预期无差异、无未提交修改。
3. 浏览器打开原后台地址并强制刷新（`Ctrl + Shift + R` / `Cmd + Shift + R`）：
   ```text
   https://<你的域名>/<secure_path>
   ```
   本机示例：`https://panel.example.com/<secure_path>`
4. 预期看到原版 Umi + Ant Design 3 登录页与后台界面，使用原管理员账号可正常登录。
5. 如仍显示新界面：
   ```bash
   cd /www/wwwroot/your-panel
   ls storage/framework/views | head
   php artisan view:clear
   ```
   并检查是否有 CDN/浏览器缓存；必要时重启 php-fpm 清理 OPcache。

## 4. 手动恢复（不使用脚本）

如果脚本不可用或只想手工操作，按以下步骤：

### 方式 A：使用备份文件

```bash
PANEL=/www/wwwroot/your-panel
cd "$PANEL"

# 1. 查看最新备份时间戳
cat storage/app/admin-antd-backup/LATEST

# 2. 还原原版模板（把 <时间戳> 替换为上一步输出）
cp "storage/app/admin-antd-backup/<时间戳>/admin.blade.php" \
   resources/views/admin.blade.php
chown www:www resources/views/admin.blade.php

# 3. 删除替换主题资源
rm -rf public/assets/admin-replacement \
       public/assets/admin-replacement.new \
       public/assets/admin-replacement.bak-*

# 4. 清理视图缓存
php artisan view:clear
```

如需指定某一次备份：

```bash
ls storage/app/admin-antd-backup/
cp storage/app/admin-antd-backup/<时间戳>/admin.blade.php \
   resources/views/admin.blade.php
```

### 方式 B：使用 Git 恢复（面板为 Git 部署且原模板无本地修改时）

```bash
cd /www/wwwroot/your-panel
git checkout -- resources/views/admin.blade.php
rm -rf public/assets/admin-replacement \
       public/assets/admin-replacement.new \
       public/assets/admin-replacement.bak-*
php artisan view:clear
```

> 若原模板在上游版本中也有变化，`git checkout` 会恢复为当前仓库 HEAD 的版本；需要与上游保持一致时推荐此方式。若曾手工改过模板，请使用方式 A 的备份文件。

## 5. 恢复后的清理（可选）

确认原版运行稳定后，可删除备份目录释放极少量空间：

```bash
rm -rf /www/wwwroot/your-panel/storage/app/admin-antd-backup
```

删除后将无法再用恢复脚本自动回滚，请确认不再需要后再执行。

## 6. 特殊情况处理

| 情况 | 处理方式 |
| --- | --- |
| 已执行过 `update.sh` / `git reset --hard` | `resources/views/admin.blade.php` 已被还原为上游原版，通常只需删除 `public/assets/admin-replacement/` 并 `php artisan view:clear` |
| 替换脚本中途失败 | 检查 `resources/views/admin.blade.php` 是否有 `xiaov2board-admin-antd-replacement` 标记；如已覆盖，按第 4 节从 `storage/app/admin-antd-backup/<时间戳>/` 还原 |
| 找不到 `LATEST` 文件 | 查看 `storage/app/admin-antd-backup/` 下的时间戳目录，手动 `--backup <时间戳>` 或按方式 A 复制 |
| 想保留替换版资源稍后切换 | 恢复时加 `--keep-assets`，或手动只还原 `admin.blade.php` |
| 使用自定义 `--dir` 目录名 | 恢复脚本会读取 `meta.json` 中的 `dir` 自动定位；手工恢复时替换为实际目录名 |
