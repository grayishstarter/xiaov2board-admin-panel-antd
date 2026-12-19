#!/usr/bin/env node
/**
 * 用 Ant Design 6 后台替换 xiaov2board 原版后台入口。
 *
 * 用法：
 *   node scripts/replace-default-admin.mjs
 *   node scripts/replace-default-admin.mjs --panel /www/wwwroot/your-panel
 *   node scripts/replace-default-admin.mjs --panel <面板目录> --dir admin-replacement --skip-build
 *
 * 行为：
 * 1. 构建本项目（除非 --skip-build）；
 * 2. 把产物复制到面板 public/assets/<dir>/，不覆盖原版 public/assets/admin/；
 * 3. 首次替换前备份 resources/views/admin.blade.php 到 storage/app/admin-antd-backup/<时间戳>/；
 * 4. 生成新的 admin.blade.php：保留原版 window.settings 注入，加载新构建产物；
 * 5. 清理 Laravel 视图缓存（除非 --skip-view-clear）。
 *
 * 回滚请使用 scripts/restore-default-admin.mjs。
 */

import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ADMIN_MARKER, renderAdminBlade } from './admin-blade.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MARKER = ADMIN_MARKER

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

function flag(name) {
  return process.argv.includes(`--${name}`)
}

const panel = path.resolve(arg('panel', process.env.PANEL_ROOT || '/www/wwwroot/your-panel'))
const dir = arg('dir', 'admin-replacement').replace(/^\/+|\/+$/g, '')
const bladePath = path.join(panel, 'resources/views/admin.blade.php')
const publicDir = path.join(panel, 'public')
const assetsDir = path.join(publicDir, 'assets')
const target = path.join(assetsDir, dir)
const stage = path.join(assetsDir, `${dir}.new`)
const dist = path.join(ROOT, 'dist')
const backupRoot = path.join(panel, 'storage/app/admin-antd-backup')

if (!dir || dir.includes('/') || dir.includes('..')) {
  console.error('✗ --dir 只能是单层目录名，例如 admin-replacement')
  process.exit(1)
}
if (!fs.existsSync(panel)) {
  console.error(`✗ 面板目录不存在：${panel}`)
  process.exit(1)
}
if (!fs.existsSync(bladePath)) {
  console.error(`✗ 未找到原版后台模板：${bladePath}`)
  process.exit(1)
}

if (!flag('skip-build')) {
  console.log('→ 构建前端…')
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' })
  if (build.status !== 0) {
    console.error('✗ 构建失败')
    process.exit(build.status || 1)
  }
}

const distAppJs = path.join(dist, 'app.js')
const distAppCss = path.join(dist, 'app.css')
const distAssets = path.join(dist, 'assets')
for (const file of [distAppJs, distAppCss, distAssets]) {
  if (!fs.existsSync(file)) {
    console.error(`✗ 构建产物缺失：${file}，请先执行 npm run build`)
    process.exit(1)
  }
}

// ===== 备份原版模板（仅首次） =====
const existingBlade = fs.readFileSync(bladePath, 'utf8')
const alreadyReplaced = existingBlade.includes(MARKER)
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
let backupStamp = stamp

fs.mkdirSync(backupRoot, { recursive: true })

if (alreadyReplaced) {
  const latestFile = path.join(backupRoot, 'LATEST')
  if (!fs.existsSync(latestFile)) {
    console.error('✗ 当前后台已是替换版，但未找到原版备份记录（storage/app/admin-antd-backup/LATEST）。')
    console.error('  请先恢复原版 admin.blade.php（见 docs/RESTORE_DEFAULT_ADMIN.md）后再重新替换。')
    process.exit(1)
  }
  backupStamp = fs.readFileSync(latestFile, 'utf8').trim()
  const originalBackup = path.join(backupRoot, backupStamp, 'admin.blade.php')
  if (!fs.existsSync(originalBackup)) {
    console.error(`✗ 原版备份不存在：${originalBackup}`)
    process.exit(1)
  }
  console.log(`→ 检测到已替换，沿用原版备份：${backupStamp}`)
} else {
  const backupDir = path.join(backupRoot, backupStamp)
  fs.mkdirSync(backupDir, { recursive: true })
  const backupBlade = path.join(backupDir, 'admin.blade.php')
  fs.copyFileSync(bladePath, backupBlade)
  fs.writeFileSync(
    path.join(backupDir, 'meta.json'),
    `${JSON.stringify(
      {
        timestamp: backupStamp,
        createdAt: new Date().toISOString(),
        panel,
        dir,
        bladePath,
        originalBladeBackup: backupBlade,
        deployedDir: `/assets/${dir}/`,
      },
      null,
      2,
    )}\n`,
    'utf8',
  )
  fs.writeFileSync(path.join(backupRoot, 'LATEST'), `${backupStamp}\n`, 'utf8')
  console.log(`→ 已备份原版后台模板：${backupBlade}`)
}

// ===== 复制新主题静态资源 =====
console.log(`→ 准备部署目录 ${stage}`)
fs.rmSync(stage, { recursive: true, force: true })
fs.mkdirSync(stage, { recursive: true })
fs.copyFileSync(distAppJs, path.join(stage, 'app.js'))
fs.copyFileSync(distAppCss, path.join(stage, 'app.css'))
fs.cpSync(distAssets, path.join(stage, 'assets'), { recursive: true })

const bakStamp = stamp
if (fs.existsSync(target)) {
  const old = path.join(assetsDir, `${dir}.bak-${bakStamp}`)
  fs.renameSync(target, old)
  console.log(`→ 已保留上一版资源：${old}`)
}
fs.renameSync(stage, target)
console.log(`✓ 已部署静态资源：${target}`)

// ===== 生成后台 Blade 模板 =====
const blade = renderAdminBlade(dir)

let originalStat = null
try {
  originalStat = fs.statSync(bladePath)
} catch {
  // 忽略
}

fs.writeFileSync(bladePath, blade, 'utf8')
if (originalStat) {
  try {
    fs.chmodSync(bladePath, originalStat.mode)
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      fs.chownSync(bladePath, originalStat.uid, originalStat.gid)
    }
  } catch (error) {
    console.warn(`⚠ 恢复后台模板权限失败：${error.message}`)
  }
}
console.log(`✓ 已替换后台模板：${bladePath}`)

// ===== 权限 =====
if (!flag('no-chown')) {
  try {
    execFileSync('chown', ['-R', 'www:www', target], { stdio: 'ignore' })
    execFileSync('chmod', ['-R', 'u=rwX,go=rX', target], { stdio: 'ignore' })
    console.log('→ 已设置资源目录 www:www 与 755/644 权限')
  } catch {
    console.warn('⚠ 无法设置 www:www 权限，请手动检查 public/assets/' + dir)
  }
}

// ===== 清理视图缓存 =====
if (!flag('skip-view-clear')) {
  const clear = spawnSync('php', ['artisan', 'view:clear'], { cwd: panel, stdio: 'inherit' })
  if (clear.status !== 0) {
    console.warn('⚠ 自动清理视图缓存失败，请手动执行：')
    console.warn(`  cd ${panel} && php artisan view:clear`)
  }
}

console.log('')
console.log('✓ 原版后台替换完成')
console.log(`  静态资源：/assets/${dir}/`)
console.log(`  原版模板备份：${path.join(backupRoot, backupStamp, 'admin.blade.php')}`)
console.log('')
console.log('验证：')
console.log('  1. 打开原后台地址 https://<域名>/<secure_path>（原地址不变）')
console.log('  2. 强制刷新浏览器（Ctrl+Shift+R）')
console.log('  3. 确认页面标题、Logo、登录与各菜单接口正常')
console.log('')
console.log('恢复原版：')
console.log(`  node scripts/restore-default-admin.mjs --panel ${panel}`)
