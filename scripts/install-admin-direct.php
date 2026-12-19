<?php
/**
 * 直接覆盖原版后台静态资源（public/assets/admin/）的安装/更新脚本。
 *
 * 不修改 resources/views/admin.blade.php，适用于生产无 npm/Node 环境。
 *
 * 用法（在解压后的发布包目录执行）：
 *   php install.php /www/wwwroot/your-panel
 *
 * 覆盖文件：
 *   public/assets/admin/umi.js
 *   public/assets/admin/umi.css
 *   public/assets/admin/vendors.async.js
 *   public/assets/admin/components.async.js
 *   public/assets/admin/components.chunk.css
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

$directMarker = 'xiaov2board-admin-direct-replacement';
$replacementMarker = 'xiaov2board-admin-antd-replacement';
$sourceDir = $releaseDir . '/admin';
$panel = rtrim($panel, '/');
$assetsDir = $panel . '/public/assets/admin';
$bladePath = $panel . '/resources/views/admin.blade.php';
$directBackupRoot = $panel . '/storage/app/admin-direct-backup';
$replacementBackupRoot = $panel . '/storage/app/admin-antd-backup';

$files = ['umi.js', 'umi.css', 'vendors.async.js', 'components.async.js', 'components.chunk.css'];

if (!is_dir($panel . '/resources/views') || !is_file($panel . '/resources/views/admin.blade.php')) {
    fail("面板目录无效（缺少 resources/views/admin.blade.php）：{$panel}");
}
if (!is_dir($assetsDir)) {
    fail("找不到原版后台资源目录：{$assetsDir}");
}
foreach ($files as $file) {
    if (!is_file($sourceDir . '/' . $file)) {
        fail("发布包缺失文件：admin/{$file}");
    }
}

// ===== 如果当前仍是我们之前的 Blade 替换版，先恢复原版 Blade =====
$currentBlade = (string)file_get_contents($bladePath);
$restoredBlade = false;
if (strpos($currentBlade, $replacementMarker) !== false) {
    $latestFile = $replacementBackupRoot . '/LATEST';
    if (!is_file($latestFile)) {
        fail('检测到当前仍为替换版 Blade，且找不到原版模板备份，请先按恢复文档还原 admin.blade.php');
    }
    $stamp = trim((string)file_get_contents($latestFile));
    $originalBlade = $replacementBackupRoot . '/' . $stamp . '/admin.blade.php';
    if (!is_file($originalBlade)) {
        fail("原版 Blade 备份不存在：{$originalBlade}");
    }
    if (!copy($originalBlade, $bladePath)) {
        fail('还原原版 admin.blade.php 失败');
    }
    $restoredBlade = true;
    echo "→ 已从备份还原原版 Blade：{$originalBlade}\n";
    foreach (glob($panel . '/public/assets/admin-replacement*') ?: [] as $old) {
        if (is_dir($old)) {
            removeDir($old);
            echo "→ 已清理旧替换目录：{$old}\n";
        }
    }
}

// ===== 首次部署备份原版静态资源 =====
$currentUmiJs = is_file($assetsDir . '/umi.js') ? (string)file_get_contents($assetsDir . '/umi.js') : '';
$alreadyDirect = $currentUmiJs !== '' && strpos($currentUmiJs, $directMarker) !== false;
$backupStamp = '';

if (!$alreadyDirect) {
    $backupStamp = date('YmdHis');
    $backupDir = $directBackupRoot . '/' . $backupStamp;
    if (!is_dir($backupDir) && !mkdir($backupDir, 0755, true) && !is_dir($backupDir)) {
        fail("无法创建原版资源备份目录：{$backupDir}");
    }
    $backedUp = [];
    foreach ($files as $file) {
        $source = $assetsDir . '/' . $file;
        if (is_file($source)) {
            if (!copy($source, $backupDir . '/' . $file)) {
                fail("备份原版资源失败：{$source}");
            }
            $backedUp[] = $file;
        }
    }
    file_put_contents($backupDir . '/meta.json', json_encode([
        'timestamp' => $backupStamp,
        'createdAt' => date('c'),
        'panel' => $panel,
        'assetsDir' => $assetsDir,
        'files' => $backedUp,
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    file_put_contents($directBackupRoot . '/LATEST', $backupStamp . "\n");
    echo "→ 已备份原版静态资源：{$backupDir}\n";
} else {
    if (is_file($directBackupRoot . '/LATEST')) {
        $backupStamp = trim((string)file_get_contents($directBackupRoot . '/LATEST'));
    }
    echo "→ 检测到已部署直接覆盖版资源，沿用原版资源备份记录\n";
}

// ===== 覆盖静态资源（逐文件临时文件 + rename） =====
foreach ($files as $file) {
    $source = $sourceDir . '/' . $file;
    $target = $assetsDir . '/' . $file;
    $tmp = $target . '.new';
    if (!copy($source, $tmp)) {
        fail("复制文件失败：{$source}");
    }
    @chmod($tmp, 0644);
    if (!rename($tmp, $target)) {
        @unlink($tmp);
        fail("替换文件失败：{$target}");
    }
}
echo "✓ 已覆盖原版后台静态资源：{$assetsDir}\n";

// ===== 同步属主权限 =====
$uid = @fileowner($assetsDir);
$gid = @filegroup($assetsDir);
if ($uid !== false && $gid !== false && function_exists('posix_geteuid') && posix_geteuid() === 0) {
    foreach ($files as $file) {
        @chown($assetsDir . '/' . $file, $uid);
        @chgrp($assetsDir . '/' . $file, $gid);
    }
    if (file_exists($bladePath)) {
        @chown($bladePath, $uid);
        @chgrp($bladePath, $gid);
    }
    echo "→ 已同步文件属主权限\n";
}

// ===== 视图缓存（仅 Blade 被还原时） =====
if ($restoredBlade) {
    $artisan = $panel . '/artisan';
    if (is_file($artisan) && defined('PHP_BINARY') && PHP_BINARY) {
        $cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($artisan) . ' view:clear';
        $output = [];
        $code = 0;
        exec('cd ' . escapeshellarg($panel) . ' && ' . $cmd . ' 2>&1', $output, $code);
        if ($code === 0) {
            echo "✓ 已清理 Laravel 视图缓存\n";
        } else {
            echo "⚠ 清理视图缓存失败，请手动执行：cd {$panel} && php artisan view:clear\n";
        }
    }
}

echo "\n✓ 原版后台资源直接覆盖完成\n";
echo "  后台地址：https://<域名>/<secure_path>（原地址不变）\n";
echo "  原版 Blade 未修改；如启用了 CDN/强缓存，请刷新或清理缓存，必要时升级 app.version\n";
if ($backupStamp !== '') {
    echo "  原版资源备份：{$directBackupRoot}/{$backupStamp}\n";
}
