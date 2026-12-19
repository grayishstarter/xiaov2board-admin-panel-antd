#!/usr/bin/env node
/**
 * 恢复 xiaov2board 原版后台入口。
 *
 * 用法：
 *   node scripts/restore-default-admin.mjs
 *   node scripts/restore-default-admin.mjs --panel /www/wwwroot/your-panel
 *   node scripts/restore-default-admin.mjs --panel <面板目录> --backup <时间戳> --keep-assets
 *
 * 行为：
 * 1. 从 storage/app/admin-antd-backup/<时间戳>/admin.blade.php 还原原版模板；
 * 2. 删除 public/assets/<dir>/ 下的替换主题资源（--keep-assets 可保留）；
 * 3. 清理 Laravel 视图缓存（除非 --skip-view-clear）。
 */

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

function flag(name) {
  return process.argv.includes(`--${name}`)
}

const panel = path.resolve(arg('panel', process.env.PANEL_ROOT || '/www/wwwroot/your-panel'))
const bladePath = path.join(panel, 'resources/views/admin.blade.php')
const publicDir = path.join(panel, 'public')
const assetsDir = path.join(publicDir, 'assets')
const backupRoot = path.join(panel, 'storage/app/admin-antd-backup')

if (!fs.existsSync(panel)) {
  console.error(`✗ 面板目录不存在：${panel}`)
  process.exit(1)
}

let stamp = arg('backup', '')
if (!stamp) {
  const latestFile = path.join(backupRoot, 'LATEST')
  if (!fs.existsSync(latestFile)) {
    console.error(`✗ 未找到备份记录：${latestFile}`)
    console.error('  若从未运行过替换脚本，原版文件可能未被修改，可用 git 检查：')
    console.error(`  cd ${panel} && git status -- resources/views/admin.blade.php`)
    process.exit(1)
  }
  stamp = fs.readFileSync(latestFile, 'utf8').trim()
}

const backupDir = path.join(backupRoot, stamp)
const backupBlade = path.join(backupDir, 'admin.blade.php')
const metaFile = path.join(backupDir, 'meta.json')

if (!fs.existsSync(backupBlade)) {
  console.error(`✗ 原版模板备份不存在：${backupBlade}`)
  process.exit(1)
}

let meta = { dir: 'admin-replacement' }
if (fs.existsSync(metaFile)) {
  try {
    meta = { ...meta, ...JSON.parse(fs.readFileSync(metaFile, 'utf8')) }
  } catch {
    console.warn('⚠ 备份元数据解析失败，使用默认部署目录 admin-replacement')
  }
}

// ===== 还原原版 Blade =====
let currentStat = null
try {
  currentStat = fs.statSync(bladePath)
} catch {
  // 忽略
}

fs.mkdirSync(path.dirname(bladePath), { recursive: true })
fs.copyFileSync(backupBlade, bladePath)
if (currentStat) {
  try {
    fs.chmodSync(bladePath, currentStat.mode)
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      fs.chownSync(bladePath, currentStat.uid, currentStat.gid)
    }
  } catch (error) {
    console.warn(`⚠ 恢复后台模板权限失败：${error.message}`)
  }
}
console.log(`✓ 已还原原版后台模板：${bladePath}`)
console.log(`  备份来源：${backupBlade}`)

// ===== 清理替换主题资源 =====
if (!flag('keep-assets')) {
  const dir = String(meta.dir || 'admin-replacement').replace(/^\/+|\/+$/g, '')
  const target = path.join(assetsDir, dir)
  const stage = path.join(assetsDir, `${dir}.new`)

  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true })
    console.log(`✓ 已删除替换主题资源：${target}`)
  }
  if (fs.existsSync(stage)) {
    fs.rmSync(stage, { recursive: true, force: true })
    console.log(`✓ 已删除残留临时目录：${stage}`)
  }

  // 同时清理重复替换时产生的上一版备份目录（仅清理本项目生成的 <dir>.bak-*）
  try {
    for (const name of fs.readdirSync(assetsDir)) {
      if (name.startsWith(`${dir}.bak-`)) {
        fs.rmSync(path.join(assetsDir, name), { recursive: true, force: true })
        console.log(`✓ 已清理替换版旧资源：${name}`)
      }
    }
  } catch {
    // 忽略目录读取失败
  }
  console.log('→ 原版 public/assets/admin/ 未被修改，保持原样')
} else {
  console.log('→ 已按 --keep-assets 保留替换主题资源目录')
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
console.log('✓ 原版后台已恢复')
console.log('  备份目录仍保留，便于审计或再次恢复：' + backupDir)
console.log('')
console.log('验证：')
console.log('  1. 打开原后台地址 https://<域名>/<secure_path>')
console.log('  2. 强制刷新浏览器（Ctrl+Shift+R）')
console.log('  3. 页面应恢复为原版 Umi/Ant Design 3 界面')
console.log(`  4. 可选校验：cd ${panel} && git diff -- resources/views/admin.blade.php 应无差异`)
