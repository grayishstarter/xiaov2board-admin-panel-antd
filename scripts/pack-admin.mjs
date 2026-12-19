#!/usr/bin/env node
/**
 * 本地构建并打包替换原版后台所需的静态文件，供生产环境无 npm 部署。
 *
 * 用法：
 *   npm run pack:admin
 *   node scripts/pack-admin.mjs --skip-build
 *   node scripts/pack-admin.mjs --out release
 *
 * 产物：
 *   release/admin-replacement/  静态资源（app.js、app.css、assets/）
 *   release/admin.blade.php     固定的 Blade 模板（首次安装使用）
 *   release/install.php         PHP 安装/更新脚本（可选）
 *   release/admin-replacement.tar.gz 完整发布包
 */

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderAdminBlade } from './admin-blade.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

function flag(name) {
  return process.argv.includes(`--${name}`)
}

if (!flag('skip-build')) {
  console.log('→ 构建前端…')
  const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' })
  if (build.status !== 0) {
    console.error('✗ 构建失败')
    process.exit(build.status || 1)
  }
}

const dist = path.join(ROOT, 'dist')
const required = [path.join(dist, 'app.js'), path.join(dist, 'app.css'), path.join(dist, 'assets')]
for (const file of required) {
  if (!fs.existsSync(file)) {
    console.error(`✗ 构建产物缺失：${file}`)
    console.error('  请确认 vite.config.ts 已固定入口为 app.js / app.css')
    process.exit(1)
  }
}

const releaseRoot = path.resolve(arg('out', path.join(ROOT, 'release')))
const bundleDir = path.join(releaseRoot, 'admin-replacement')

fs.rmSync(releaseRoot, { recursive: true, force: true })
fs.mkdirSync(bundleDir, { recursive: true })

fs.copyFileSync(path.join(dist, 'app.js'), path.join(bundleDir, 'app.js'))
fs.copyFileSync(path.join(dist, 'app.css'), path.join(bundleDir, 'app.css'))
fs.cpSync(path.join(dist, 'assets'), path.join(bundleDir, 'assets'), { recursive: true })

fs.writeFileSync(
  path.join(releaseRoot, 'admin.blade.php'),
  renderAdminBlade('admin-replacement'),
  'utf8',
)

const installer = path.join(ROOT, 'scripts', 'install-admin-panel.php')
if (fs.existsSync(installer)) {
  fs.copyFileSync(installer, path.join(releaseRoot, 'install.php'))
}

const archive = path.join(releaseRoot, 'admin-replacement.tar.gz')
const tar = spawnSync(
  'tar',
  ['-czf', archive, '-C', releaseRoot, 'admin-replacement', 'admin.blade.php', 'install.php'],
  { stdio: 'inherit' },
)
if (tar.status !== 0) {
  console.error('✗ 打包 tar.gz 失败；静态目录仍可直接上传部署')
} else {
  console.log(`✓ 已生成发布包：${archive}`)
}

console.log('')
console.log('本地打包完成：')
console.log(`  静态目录：${bundleDir}`)
console.log(`  Blade 模板：${path.join(releaseRoot, 'admin.blade.php')}`)
console.log(`  安装脚本：${path.join(releaseRoot, 'install.php')}`)
console.log(`  发布压缩包：${archive}`)
console.log('')
console.log('生产部署（无需 npm）：')
console.log('  1. 上传 release/admin-replacement.tar.gz 到面板服务器')
console.log('  2. 解压后执行：php install.php /www/wwwroot/<面板目录>')
console.log('  3. 后续更新同样操作即可，Blade 无需重新生成，也无须 npm')
