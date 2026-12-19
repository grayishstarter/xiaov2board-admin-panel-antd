#!/usr/bin/env node
/**
 * 从面板 config/v2board.php + config/app.php 生成前端运行时配置。
 *
 * 用法：
 *   node scripts/sync-runtime-config.mjs
 *   node scripts/sync-runtime-config.mjs --panel /www/wwwroot/your-panel --out public/runtime-config.json
 *
 * 只输出白名单字段，绝不写入 server_token、数据库口令、APP_KEY 等敏感值。
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function arg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] || fallback
}

const panel = path.resolve(arg('panel', process.env.PANEL_ROOT || '/www/wwwroot/your-panel'))
const out = path.resolve(arg('out', path.join(ROOT, 'public/runtime-config.json')))

function phpQuote(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

const php = `
require '${phpQuote(panel)}/vendor/autoload.php';
$c = require '${phpQuote(panel)}/config/v2board.php';
$a = require '${phpQuote(panel)}/config/app.php';
echo json_encode([
  'title' => $c['app_name'] ?? 'V2Board',
  'securePath' => $c['secure_path'] ?? '',
  'logo' => $c['logo'] ?? null,
  'version' => $a['version'] ?? '',
  'appUrl' => $c['app_url'] ?? null,
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
`

let config
try {
  const raw = execFileSync('php', ['-r', php], {
    cwd: panel,
    encoding: 'utf8',
    timeout: 15000,
  })
  config = JSON.parse(raw)
} catch (error) {
  console.error('✗ 读取面板配置失败：', error.message)
  process.exit(1)
}

if (!config.securePath) {
  console.warn('⚠ securePath 为空。请确认 config/v2board.php 中 secure_path 已配置。')
}

fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, `${JSON.stringify(config, null, 2)}\n`, 'utf8')

console.log(`✓ 已生成 ${out}`)
console.log(`  title: ${config.title}`)
console.log(`  securePath: ${config.securePath || '(空)'}`)
console.log(`  version: ${config.version || '(空)'}`)