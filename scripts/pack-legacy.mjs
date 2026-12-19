#!/usr/bin/env node
/**
 * 直接覆盖原版后台静态资源（assets/admin/*）的发布包构建脚本。
 *
 * 无需修改 admin.blade.php：
 *   - umi.js 为单文件 IIFE 前端应用
 *   - umi.css 为全部样式
 *   - vendors.async.js / components.async.js / components.chunk.css 置空
 *
 * 用法：
 *   npm run pack:legacy
 *   node scripts/pack-legacy.mjs --skip-build
 */

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MARKER = 'xiaov2board-admin-direct-replacement'

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

function flag(name) {
  return process.argv.includes(`--${name}`)
}

if (!flag('skip-build')) {
  console.log('→ 构建原版资源覆盖产物…')
  const viteBin = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite')
  const build = spawnSync(viteBin, ['build', '--config', 'vite.config.legacy.ts'], {
    cwd: ROOT,
    stdio: 'inherit',
  })
  if (build.status !== 0) {
    console.error('✗ 构建失败')
    process.exit(build.status || 1)
  }
}

const dist = path.join(ROOT, 'dist-legacy')
const jsPath = path.join(dist, 'umi.js')
const cssPath = path.join(dist, 'umi.css')
if (!fs.existsSync(jsPath) || !fs.existsSync(cssPath)) {
  console.error('✗ 未找到 dist-legacy/umi.js 或 umi.css')
  process.exit(1)
}

const js = fs.readFileSync(jsPath, 'utf8')
const css = fs.readFileSync(cssPath, 'utf8')
if (!js.startsWith(`/* ${MARKER} */`)) {
  fs.writeFileSync(jsPath, `/* ${MARKER} */\n${js}`, 'utf8')
}
if (!css.startsWith(`/* ${MARKER} */`)) {
  fs.writeFileSync(cssPath, `/* ${MARKER} */\n${css}`, 'utf8')
}

const releaseRoot = path.resolve(arg('out', path.join(ROOT, 'release-legacy')))
const adminDir = path.join(releaseRoot, 'admin')
fs.rmSync(releaseRoot, { recursive: true, force: true })
fs.mkdirSync(adminDir, { recursive: true })

fs.copyFileSync(jsPath, path.join(adminDir, 'umi.js'))
fs.copyFileSync(cssPath, path.join(adminDir, 'umi.css'))
fs.writeFileSync(path.join(adminDir, 'vendors.async.js'), `/* ${MARKER} */\n`, 'utf8')
fs.writeFileSync(path.join(adminDir, 'components.async.js'), `/* ${MARKER} */\n`, 'utf8')
fs.writeFileSync(path.join(adminDir, 'components.chunk.css'), `/* ${MARKER} */\n`, 'utf8')

const installer = path.join(ROOT, 'scripts', 'install-admin-direct.php')
if (fs.existsSync(installer)) {
  fs.copyFileSync(installer, path.join(releaseRoot, 'install.php'))
}

const archive = path.join(releaseRoot, 'admin-direct.tar.gz')
const tar = spawnSync('tar', ['-czf', archive, '-C', releaseRoot, 'admin', 'install.php'], {
  stdio: 'inherit',
})
if (tar.status !== 0) {
  console.error('✗ 打包 tar.gz 失败；admin/ 目录仍可直接上传')
} else {
  console.log(`✓ 已生成发布包：${archive}`)
}

console.log('')
console.log('本地打包完成（直接覆盖原版 assets/admin/）：')
console.log(`  资源目录：${adminDir}`)
console.log(`  安装脚本：${path.join(releaseRoot, 'install.php')}`)
console.log(`  发布压缩包：${archive}`)
console.log('')
console.log('生产部署（原版 Blade 无需修改，无需 npm）：')
console.log('  1. 上传 release-legacy/admin-direct.tar.gz 到面板服务器')
console.log('  2. 解压后执行：php install.php /www/wwwroot/<面板目录>')
console.log('  3. 刷新后台页面（必要时强刷浏览器缓存）')
