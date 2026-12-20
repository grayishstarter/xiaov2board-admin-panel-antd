import { theme, type ThemeConfig } from 'antd'

export type ThemeMode = 'light' | 'dark'

export interface ThemePalette {
  primary: string
  primaryHover: string
  primaryActive: string
  primaryContrast: string
  navActiveBg: string
  primaryTint: string
  primaryBorder: string
  bgLayout: string
  bgSidebar: string
  bgHeader: string
  bgContainer: string
  bgElevated: string
  border: string
  borderStrong: string
  text: string
  textSecondary: string
  textTertiary: string
  fillHover: string
  mask: string
  focusRing: string
  shadowCard: string
  shadowPop: string
  shadowAuth: string
  nodeChildBg: string
  nodeChildHoverBg: string
  success: string
  successBg: string
  successBorder: string
  warning: string
  warningBg: string
  warningBorder: string
  danger: string
  dangerBg: string
  dangerBorder: string
  /** 图形指示色：用于状态圆点等小面积图形，亮色下比文字语义色更鲜亮 */
  dotSuccess: string
  dotWarning: string
  dotDanger: string
  info: string
  infoBg: string
  infoBorder: string
  neutral: string
  neutralBg: string
  neutralBorder: string
  alertDangerColor: string
  alertDangerBg: string
  alertDangerBorder: string
  alertWarningColor: string
  alertWarningBg: string
  alertWarningBorder: string
  alertInfoColor: string
  alertInfoBg: string
  alertInfoBorder: string
  chartOrders: string
  chartRegistrations: string
  chartCommission: string
  chartNeutral: string
  loginGlow1: string
  loginGlow2: string
  bannerGlow: string
}

/** 全站字体栈：与 Ant Design token 共用，保证原生文本与组件字体一致 */
export const FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'HarmonyOS Sans SC', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Helvetica Neue', Arial, sans-serif"

/** 「墨海灰蓝」主题：亮色与暗色成对定义，作为 CSS 变量与 Ant Design token 的唯一来源 */
export const PALETTES: Record<ThemeMode, ThemePalette> = {
  light: {
    primary: '#245b9e',
    primaryHover: '#2f6dbb',
    primaryActive: '#1b4a85',
    primaryContrast: '#ffffff',
    navActiveBg: '#e3edf9',
    primaryTint: '#edf3fa',
    primaryBorder: '#b9cde6',
    bgLayout: '#f2f4f8',
    bgSidebar: '#f8fafc',
    bgHeader: '#ffffff',
    bgContainer: '#ffffff',
    bgElevated: '#ffffff',
    border: '#e3e8ef',
    borderStrong: '#cbd5e3',
    text: 'rgba(15, 23, 42, 0.90)',
    textSecondary: 'rgba(15, 23, 42, 0.68)',
    textTertiary: 'rgba(15, 23, 42, 0.58)',
    fillHover: 'rgba(15, 23, 42, 0.05)',
    mask: 'rgba(15, 23, 42, 0.45)',
    focusRing: 'rgba(36, 91, 158, 0.16)',
    shadowCard: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px rgba(15, 23, 42, 0.03)',
    shadowPop: '0 12px 32px rgba(15, 23, 42, 0.12)',
    shadowAuth: '0 16px 48px rgba(15, 23, 42, 0.12)',
    nodeChildBg: '#e9edf3',
    nodeChildHoverBg: '#dfe5ee',
    success: '#15803d',
    successBg: '#ecf7f0',
    successBorder: '#c6e6d3',
    warning: '#b45309',
    warningBg: '#fdf6e7',
    warningBorder: '#f3ddb3',
    danger: '#b42318',
    dangerBg: '#fdeeee',
    dangerBorder: '#f4c9c5',
    dotSuccess: '#16a34a',
    dotWarning: '#f59e0b',
    dotDanger: '#ef4444',
    info: '#245b9e',
    infoBg: '#edf3fa',
    infoBorder: '#c6d7ec',
    neutral: '#56657a',
    neutralBg: '#f1f4f8',
    neutralBorder: '#dee5ee',
    alertDangerColor: '#b42318',
    alertDangerBg: '#fdeeee',
    alertDangerBorder: '#f4c9c5',
    alertWarningColor: '#b45309',
    alertWarningBg: '#fdf6e7',
    alertWarningBorder: '#f3ddb3',
    alertInfoColor: '#245b9e',
    alertInfoBg: '#edf3fa',
    alertInfoBorder: '#c6d7ec',
    chartOrders: '#0f766e',
    chartRegistrations: '#6d4cd8',
    chartCommission: '#b45309',
    chartNeutral: '#64748b',
    loginGlow1: 'rgba(36, 91, 158, 0.10)',
    loginGlow2: 'rgba(47, 109, 187, 0.10)',
    bannerGlow: 'rgba(36, 91, 158, 0.10)',
  },
  dark: {
    primary: '#7aa2f7',
    primaryHover: '#9ab8ff',
    primaryActive: '#5f8ee8',
    primaryContrast: '#0a1830',
    navActiveBg: 'rgba(122, 162, 247, 0.18)',
    primaryTint: 'rgba(122, 162, 247, 0.12)',
    primaryBorder: 'rgba(122, 162, 247, 0.45)',
    bgLayout: '#0f172a',
    bgSidebar: '#0b1324',
    bgHeader: '#121b2e',
    bgContainer: '#172033',
    bgElevated: '#202c42',
    border: '#2d3b54',
    borderStrong: '#3d4f6d',
    text: 'rgba(226, 232, 240, 0.92)',
    textSecondary: 'rgba(203, 213, 225, 0.80)',
    textTertiary: 'rgba(148, 163, 184, 0.72)',
    fillHover: 'rgba(148, 163, 184, 0.12)',
    mask: 'rgba(2, 6, 23, 0.65)',
    focusRing: 'rgba(122, 162, 247, 0.22)',
    shadowCard: 'none',
    shadowPop: '0 12px 32px rgba(2, 6, 23, 0.60)',
    shadowAuth: '0 16px 48px rgba(2, 6, 23, 0.55)',
    nodeChildBg: '#1d283b',
    nodeChildHoverBg: '#27344b',
    success: '#4ade80',
    successBg: 'rgba(74, 222, 128, 0.12)',
    successBorder: 'rgba(74, 222, 128, 0.30)',
    warning: '#fbbf24',
    warningBg: 'rgba(251, 191, 36, 0.12)',
    warningBorder: 'rgba(251, 191, 36, 0.30)',
    danger: '#f87171',
    dangerBg: 'rgba(248, 113, 113, 0.13)',
    dangerBorder: 'rgba(248, 113, 113, 0.32)',
    dotSuccess: '#4ade80',
    dotWarning: '#fbbf24',
    dotDanger: '#f87171',
    info: '#93b4f9',
    infoBg: 'rgba(122, 162, 247, 0.14)',
    infoBorder: 'rgba(122, 162, 247, 0.36)',
    neutral: '#9aa8bb',
    neutralBg: 'rgba(148, 163, 184, 0.12)',
    neutralBorder: 'rgba(148, 163, 184, 0.28)',
    alertDangerColor: '#f87171',
    alertDangerBg: 'rgba(248, 113, 113, 0.13)',
    alertDangerBorder: 'rgba(248, 113, 113, 0.32)',
    alertWarningColor: '#fbbf24',
    alertWarningBg: 'rgba(251, 191, 36, 0.12)',
    alertWarningBorder: 'rgba(251, 191, 36, 0.30)',
    alertInfoColor: '#93b4f9',
    alertInfoBg: 'rgba(122, 162, 247, 0.14)',
    alertInfoBorder: 'rgba(122, 162, 247, 0.36)',
    chartOrders: '#2dd4bf',
    chartRegistrations: '#a78bfa',
    chartCommission: '#fbbf24',
    chartNeutral: '#94a3b8',
    loginGlow1: 'rgba(122, 162, 247, 0.12)',
    loginGlow2: 'rgba(154, 184, 255, 0.08)',
    bannerGlow: 'rgba(122, 162, 247, 0.12)',
  },
}

const CSS_VAR_MAP: Record<keyof ThemePalette, string> = {
  primary: '--v2-primary',
  primaryHover: '--v2-primary-hover',
  primaryActive: '--v2-primary-active',
  primaryContrast: '--v2-primary-contrast',
  navActiveBg: '--v2-nav-active-bg',
  primaryTint: '--v2-primary-tint',
  primaryBorder: '--v2-primary-border',
  bgLayout: '--v2-bg-layout',
  bgSidebar: '--v2-bg-sidebar',
  bgHeader: '--v2-bg-header',
  bgContainer: '--v2-bg-container',
  bgElevated: '--v2-bg-elevated',
  border: '--v2-border',
  borderStrong: '--v2-border-strong',
  text: '--v2-text',
  textSecondary: '--v2-text-secondary',
  textTertiary: '--v2-text-tertiary',
  fillHover: '--v2-fill-hover',
  mask: '--v2-mask',
  focusRing: '--v2-focus-ring',
  shadowCard: '--v2-shadow-card',
  shadowPop: '--v2-shadow-pop',
  shadowAuth: '--v2-shadow-auth',
  nodeChildBg: '--v2-node-child-bg',
  nodeChildHoverBg: '--v2-node-child-hover-bg',
  success: '--v2-success',
  successBg: '--v2-success-bg',
  successBorder: '--v2-success-border',
  warning: '--v2-warning',
  warningBg: '--v2-warning-bg',
  warningBorder: '--v2-warning-border',
  danger: '--v2-danger',
  dangerBg: '--v2-danger-bg',
  dangerBorder: '--v2-danger-border',
  dotSuccess: '--v2-dot-success',
  dotWarning: '--v2-dot-warning',
  dotDanger: '--v2-dot-danger',
  info: '--v2-info',
  infoBg: '--v2-info-bg',
  infoBorder: '--v2-info-border',
  neutral: '--v2-neutral',
  neutralBg: '--v2-neutral-bg',
  neutralBorder: '--v2-neutral-border',
  alertDangerColor: '--v2-alert-danger-color',
  alertDangerBg: '--v2-alert-danger-bg',
  alertDangerBorder: '--v2-alert-danger-border',
  alertWarningColor: '--v2-alert-warning-color',
  alertWarningBg: '--v2-alert-warning-bg',
  alertWarningBorder: '--v2-alert-warning-border',
  alertInfoColor: '--v2-alert-info-color',
  alertInfoBg: '--v2-alert-info-bg',
  alertInfoBorder: '--v2-alert-info-border',
  chartOrders: '--v2-chart-orders',
  chartRegistrations: '--v2-chart-registrations',
  chartCommission: '--v2-chart-commission',
  chartNeutral: '--v2-chart-neutral',
  loginGlow1: '--v2-login-glow-1',
  loginGlow2: '--v2-login-glow-2',
  bannerGlow: '--v2-banner-glow',
}

export function getPalette(mode: ThemeMode): ThemePalette {
  return PALETTES[mode]
}

/** 将当前模式配色同步为根节点 CSS 变量，并更新 data-theme 与原生控件配色 */
export function applyThemePalette(mode: ThemeMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const palette = PALETTES[mode]
  root.dataset.theme = mode
  root.style.colorScheme = mode
  for (const key of Object.keys(CSS_VAR_MAP) as (keyof ThemePalette)[]) {
    root.style.setProperty(CSS_VAR_MAP[key], palette[key])
  }
}

/** Ant Design 6 全局主题：使用与 CSS 变量一致的配色，并保证暗色主按钮文字对比度 */
export function getAntdTheme(mode: ThemeMode): ThemeConfig {
  const palette = PALETTES[mode]
  return {
    algorithm: mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      fontFamily: FONT_FAMILY,
      colorPrimary: palette.primary,
      colorPrimaryHover: palette.primaryHover,
      colorPrimaryActive: palette.primaryActive,
      colorPrimaryBg: palette.navActiveBg,
      colorPrimaryBorder: palette.primaryBorder,
      colorPrimaryText: palette.primary,
      colorPrimaryTextHover: palette.primaryHover,
      colorPrimaryTextActive: palette.primaryActive,
      colorLink: palette.primary,
      colorLinkHover: palette.primaryHover,
      colorLinkActive: palette.primaryActive,
      // 语义色统一由主题 palette 派生，消除品牌蓝与 Ant Design 默认蓝的双轨
      colorInfo: palette.info,
      colorInfoBg: palette.infoBg,
      colorInfoBorder: palette.infoBorder,
      colorSuccess: palette.success,
      colorSuccessBg: palette.successBg,
      colorSuccessBorder: palette.successBorder,
      colorWarning: palette.warning,
      colorWarningBg: palette.warningBg,
      colorWarningBorder: palette.warningBorder,
      colorError: palette.danger,
      colorErrorBg: palette.dangerBg,
      colorErrorBorder: palette.dangerBorder,
      colorBgLayout: palette.bgLayout,
      colorBgContainer: palette.bgContainer,
      colorBgElevated: palette.bgElevated,
      colorBgMask: palette.mask,
      colorBorder: palette.borderStrong,
      colorBorderSecondary: palette.border,
      colorText: palette.text,
      colorTextSecondary: palette.textSecondary,
      colorTextTertiary: palette.textTertiary,
      colorTextQuaternary: palette.textTertiary,
      colorFillSecondary: palette.fillHover,
      colorFillTertiary: mode === 'dark' ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.04)',
      colorFillQuaternary: palette.fillHover,
      borderRadius: 8,
      borderRadiusLG: 12,
      borderRadiusSM: 6,
      controlHeight: 34,
      controlHeightSM: 26,
      controlHeightLG: 40,
      controlOutline: palette.focusRing,
      controlOutlineWidth: 3,
      boxShadowSecondary: palette.shadowPop,
      fontSize: 14,
      wireframe: false,
    },
    components: {
      // 暗色主色较亮，主按钮改用深色文字以满足对比度
      Button: {
        primaryColor: palette.primaryContrast,
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        fontWeight: 500,
      },
      Card: {
        bodyPadding: 20,
        headerPadding: 20,
        headerHeight: 52,
        headerFontSize: 15,
      },
      Form: {
        itemMarginBottom: 16,
        labelColor: palette.textSecondary,
        labelFontSize: 13,
      },
      // 统一全站数据表格的密度与表头层次，消除页面级零散 padding 覆盖
      Table: {
        cellPaddingBlock: 10,
        cellPaddingInline: 16,
        cellPaddingBlockMD: 10,
        cellPaddingInlineMD: 12,
        cellPaddingBlockSM: 8,
        cellPaddingInlineSM: 8,
        // 外层内容块已负责圆角裁剪，表头内部不再叠加圆角，避免两层圆角不一致露出底色
        headerBorderRadius: 0,
        headerBg: mode === 'dark' ? palette.bgElevated : palette.bgLayout,
        headerColor: palette.textSecondary,
        headerSplitColor: 'transparent',
        rowHoverBg: palette.fillHover,
        borderColor: palette.border,
      },
      Input: {
        activeShadow: `0 0 0 3px ${palette.focusRing}`,
        hoverBorderColor: palette.primaryBorder,
        activeBorderColor: palette.primary,
      },
      Select: {
        optionSelectedBg: palette.primaryTint,
        optionActiveBg: palette.fillHover,
      },
      Tabs: {
        itemColor: palette.textSecondary,
        itemHoverColor: palette.text,
        itemActiveColor: palette.primary,
        itemSelectedColor: palette.primary,
        inkBarColor: palette.primary,
        titleFontSize: 14,
        horizontalItemGutter: 24,
        horizontalItemPadding: '10px 0',
      },
      Tag: {
        defaultBg: palette.bgLayout,
        defaultColor: palette.textSecondary,
      },
      Segmented: {
        trackBg: mode === 'dark' ? palette.bgLayout : palette.fillHover,
        itemColor: palette.textSecondary,
        itemHoverColor: palette.text,
        itemSelectedBg: palette.bgContainer,
        itemSelectedColor: palette.text,
      },
    },
  }
}
