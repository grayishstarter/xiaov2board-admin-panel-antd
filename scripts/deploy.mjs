#!/usr/bin/env node
/**
 * 构建并部署到面板 public/<dir>/。
 *
 * 用法：
 *   node scripts/deploy.mjs
 *   node scripts/deploy.mjs --dir admin-antd --skip-build
 *
 * 特性：
 * - 临时目录 + 原子替换，避免旧哈希资源残留；
 * - 保留最近 3 个备份，便于回滚；
 * - 不修改面板任何 tracked 文件，升级后仍可重新部署；
 * - 服务器没有 rsync，使用 Node fs.cp。
 */

import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

function flag(name) {
  return process.argv.includes(`--${name}`)
}

const panel = path.resolve(arg('panel', process.env.PANEL_ROOT || '/www/wwwroot/your-panel'))
const dir = arg('dir', 'admin-antd').replace(/^\/+|\/+$/g, '')
const publicDir = path.join(panel, 'public')
const target = path.join(publicDir, dir)
const stage = path.join(publicDir, `${dir}.new`)
const dist = path.join(ROOT, 'dist')

if (!fs.existsSync(panel)) {
  console.error(`✗ 面板目录不存在：${panel}`)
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

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('✗ dist/index.html 不存在，请先执行 npm run build')
  process.exit(1)
}

console.log(`→ 准备部署目录 ${stage}`)
fs.rmSync(stage, { recursive: true, force: true })
fs.cpSync(dist, stage, { recursive: true })

console.log('→ 生成运行时配置…')
execFileSync('node', [path.join(ROOT, 'scripts/sync-runtime-config.mjs'), '--panel', panel, '--out', path.join(stage, 'runtime-config.json')], {
  cwd: ROOT,
  stdio: 'inherit',
})

if (!flag('no-chown')) {
  try {
    execFileSync('chown', ['-R', 'www:www', stage], { stdio: 'ignore' })
    execFileSync('chmod', ['-R', 'u=rwX,go=rX', stage], { stdio: 'ignore' })
    console.log('→ 已设置 www:www 与 755/644 权限')
  } catch {
    console.warn('⚠ 无法 chown/chmod（可能不是 root），请手动检查权限')
  }
}

const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
if (fs.existsSync(target)) {
  const backup = path.join(publicDir, `${dir}.bak-${stamp}`)
  fs.renameSync(target, backup)
  console.log(`→ 已备份旧版本：${backup}`)
}

fs.renameSync(stage, target)
console.log(`✓ 部署完成：${target}`)

// 只保留最近 3 个备份
const backups = fs
  .readdirSync(publicDir)
  .filter((name) => name.startsWith(`${dir}.bak-`))
  .sort()
  .reverse()
for (const old of backups.slice(3)) {
  fs.rmSync(path.join(publicDir, old), { recursive: true, force: true })
  console.log(`→ 清理旧备份：${old}`)
}

console.log('')
console.log('验证：')
console.log(`  curl -skI https://panel.example.com/${dir}/`)
console.log(`  curl -sk  https://panel.example.com/${dir}/runtime-config.json`)
console.log('  打开后台确认登录、仪表盘、用户、订单、节点与设置页正常。')
console.log('')
console.log('回滚：')
console.log(`  rm -rf ${target} && mv ${publicDir}/${dir}.bak-<时间戳> ${target}`)