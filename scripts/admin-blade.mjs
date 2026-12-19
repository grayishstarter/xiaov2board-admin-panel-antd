/**
 * 新后台 Blade 模板生成器。
 *
 * 入口固定为 app.js / app.css，Blade 只需生成一次；
 * 静态文件更新后通过 filemtime 查询参数自动刷新浏览器缓存。
 */

export const ADMIN_MARKER = 'xiaov2board-admin-antd-replacement'

export function renderAdminBlade(dir = 'admin-replacement') {
  const safeDir = String(dir || 'admin-replacement').replace(/^\/+|\/+$/g, '')
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <!-- ${ADMIN_MARKER} -->
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>{{ $title ?? 'V2Board' }}</title>
    <link rel="icon" href="/assets/admin/favicon.ico" />
    @php
        $adminAssetDir = public_path('assets/${safeDir}');
        $adminCssVersion = @filemtime($adminAssetDir . '/app.css') ?: '1';
    @endphp
    <link rel="stylesheet" crossorigin href="/assets/${safeDir}/app.css?v={{ $adminCssVersion }}" />
    <script>
        window.routerBase = "/";
        window.settings = {
            title: @json($title ?? 'V2Board'),
            theme: {
                sidebar: @json($theme_sidebar ?? 'light'),
                header: @json($theme_header ?? 'dark'),
                color: @json($theme_color ?? 'default'),
            },
            version: @json($version ?? ''),
            background_url: @json($background_url ?? ''),
            logo: @json($logo ?? ''),
            secure_path: @json($secure_path ?? ''),
            app_url: @json(config('v2board.app_url')),
        };
    </script>
</head>
<body>
<div id="root"></div>
<script type="module" crossorigin src="/assets/${safeDir}/app.js"></script>
</body>
</html>
`
}
