<?php
/**
 * 替换版后台安装/更新脚本（生产环境无需 Node / npm）。
 *
 * 用法（在解压后的发布包目录执行）：
 *   php install.php /www/wwwroot/your-panel
 *
 * 特性：
 * - 首次安装时备份原版 resources/views/admin.blade.php 到 storage/app/admin-antd-backup/；
 * - 静态目录采用临时目录 + 原子替换；
 * - Blade 模板内容固定，后续更新只需重复执行本脚本；
 * - 自动尽量设置文件属主与权限；仅在 Blade 内容变化时清理视图缓存。
 */

declare(strict_types=1);

$releaseDir = __DIR__;
$panelArg = $argv[1] ?? '';
$panel = $panelArg !== '' ? $panelArg : getcwd();
$panel = rtrim(str_replace('\\', '/', $panel), '/');

function fail(string $message): void
{
    fwrite(STDERR, "✗ {$message}\n");
    exit(1);
}

function removeDir(string $dir): void
{
    if (!is_dir($dir)) return;
    $items = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($items as $item) {
        if ($item->isDir() && !$item->isLink()) {
            @rmdir($item->getPathname());
        } else {
            @unlink($item->getPathname());
        }
    }
    @rmdir($dir);
}

function copyDir(string $src, string $dst): void
{
    if (!is_dir($dst)) {
        if (!mkdir($dst, 0755, true) && !is_dir($dst)) {
            fail("无法创建目录：{$dst}");
        }
    }
    $items = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::SELF_FIRST
    );
    foreach ($items as $item) {
        $relative = substr($item->getPathname(), strlen($src) + 1);
        $target = $dst . '/' . $relative;
        if ($item->isDir()) {
            if (!is_dir($target) && !mkdir($target, 0755, true) && !is_dir($target)) {
                fail("无法创建目录：{$target}");
            }
        } else {
            $parent = dirname($target);
            if (!is_dir($parent) && !mkdir($parent, 0755, true) && !is_dir($parent)) {
                fail("无法创建目录：{$parent}");
            }
            if (!copy($item->getPathname(), $target)) {
                fail("无法复制文件：{$target}");
            }
            @chmod($target, 0644);
        }
    }
}

function applyOwner(string $dir, int $uid, int $gid): void
{
    if (!function_exists('posix_geteuid') || posix_geteuid() !== 0) return;
    @chown($dir, $uid);
    @chgrp($dir, $gid);
    $items = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::SELF_FIRST
    );
    foreach ($items as $item) {
        @chown($item->getPathname(), $uid);
        @chgrp($item->getPathname(), $gid);
    }
}

$sourceDir = $releaseDir . '/admin-replacement';
$sourceBlade = $releaseDir . '/admin.blade.php';
$bladePath = $panel . '/resources/views/admin.blade.php';
$publicAssets = $panel . '/public/assets';
$targetDir = $publicAssets . '/admin-replacement';
$stageDir = $publicAssets . '/admin-replacement.new';
$backupRoot = $panel . '/storage/app/admin-antd-backup';
$marker = 'xiaov2board-admin-antd-replacement';

if (!is_dir($panel . '/resources/views')) {
    fail("面板目录无效（缺少 resources/views）：{$panel}");
}
if (!is_file($sourceBlade) || !is_dir($sourceDir) || !is_file($sourceDir . '/app.js') || !is_file($sourceDir . '/app.css')) {
    fail('发布包内容不完整，请确认已完整解压 admin-replacement.tar.gz');
}

// ===== 首次安装备份原版 Blade =====
$currentBlade = is_file($bladePath) ? (string)file_get_contents($bladePath) : '';
$alreadyReplaced = $currentBlade !== '' && strpos($currentBlade, $marker) !== false;
$backupStamp = '';

if (!$alreadyReplaced) {
    $backupStamp = date('YmdHis');
    $backupDir = $backupRoot . '/' . $backupStamp;
    if (!is_dir($backupDir) && !mkdir($backupDir, 0755, true) && !is_dir($backupDir)) {
        fail("无法创建备份目录：{$backupDir}");
    }
    if (is_file($bladePath) && !copy($bladePath, $backupDir . '/admin.blade.php')) {
        fail('备份原版 admin.blade.php 失败');
    }
    file_put_contents($backupDir . '/meta.json', json_encode([
        'timestamp' => $backupStamp,
        'createdAt' => date('c'),
        'panel' => $panel,
        'dir' => 'admin-replacement',
        'bladePath' => $bladePath,
        'originalBladeBackup' => $backupDir . '/admin.blade.php',
        'deployedDir' => '/assets/admin-replacement/',
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    file_put_contents($backupRoot . '/LATEST', $backupStamp . "\n");
    echo "→ 已备份原版后台模板：{$backupDir}/admin.blade.php\n";
} else {
    if (is_file($backupRoot . '/LATEST')) {
        $backupStamp = trim((string)file_get_contents($backupRoot . '/LATEST'));
    }
    echo "→ 检测到已替换，沿用原版备份记录\n";
}

// ===== 复制静态资源并原子切换 =====
if (!is_dir($publicAssets) && !mkdir($publicAssets, 0755, true) && !is_dir($publicAssets)) {
    fail("无法创建目录：{$publicAssets}");
}
removeDir($stageDir);
copyDir($sourceDir, $stageDir);

if (is_dir($targetDir)) {
    $oldBackup = $publicAssets . '/admin-replacement.bak-' . date('YmdHis');
    if (!rename($targetDir, $oldBackup)) {
        fail("无法备份旧静态目录：{$targetDir}");
    }
    echo "→ 已保留上一版资源：{$oldBackup}\n";
}
if (!rename($stageDir, $targetDir)) {
    fail("无法切换静态目录：{$targetDir}");
}
echo "✓ 已部署静态资源：{$targetDir}\n";

// 只保留最近一个旧资源备份
$backups = glob($publicAssets . '/admin-replacement.bak-*') ?: [];
sort($backups);
while (count($backups) > 1) {
    $old = array_shift($backups);
    removeDir($old);
    echo "→ 已清理旧备份：{$old}\n";
}

// ===== 写入固定 Blade =====
$sourceBladeContent = (string)file_get_contents($sourceBlade);
$bladeChanged = !is_file($bladePath) || (string)file_get_contents($bladePath) !== $sourceBladeContent;
if (!copy($sourceBlade, $bladePath)) {
    fail('写入 resources/views/admin.blade.php 失败');
}
echo "✓ 已更新后台模板：{$bladePath}\n";

// ===== 权限 =====
$ownerUid = @fileowner($publicAssets);
$ownerGid = @filegroup($publicAssets);
if ($ownerUid !== false && $ownerGid !== false) {
    applyOwner($targetDir, $ownerUid, $ownerGid);
    if (file_exists($bladePath)) {
        if (function_exists('posix_geteuid') && posix_geteuid() === 0) {
            @chown($bladePath, $ownerUid);
            @chgrp($bladePath, $ownerGid);
        }
    }
    echo "→ 已同步资源目录属主权限\n";
}

// ===== 清理视图缓存（仅 Blade 变化时） =====
if ($bladeChanged) {
    $artisan = $panel . '/artisan';
    if (is_file($artisan) && defined('PHP_BINARY') && PHP_BINARY) {
        $cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($artisan) . ' view:clear';
        $output = [];
        $code = 0;
        exec('cd ' . escapeshellarg($panel) . ' && ' . $cmd . ' 2>&1', $output, $code);
        if ($code === 0) {
            echo "✓ 已清理 Laravel 视图缓存\n";
        } else {
            echo "⚠ 自动清理视图缓存失败，请手动执行：cd {$panel} && php artisan view:clear\n";
        }
    }
} else {
    echo "→ Blade 模板未变化，跳过视图缓存清理\n";
}

echo "\n✓ 替换版后台部署完成\n";
echo "  访问原后台地址：https://<域名>/<secure_path>（刷新页面即可）\n";
if ($backupStamp !== '') {
    echo "  原版备份记录：{$backupRoot}/{$backupStamp}\n";
}
