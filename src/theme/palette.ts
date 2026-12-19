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
  bgContainer: string
  bgElevated: string
  border: string
  borderStrong: string
  text: string
  textSecondary: string
  textTertiary: string
  fillHover: string
  mask: string
  shadowCard: string
  shadowPop: string
  shadowAuth: string
  nodeChildBg: string
  nodeChildHoverBg: string
  alertDangerColor: string
  alertDangerBg: string
  alertDangerBorder: string
  alertWarningColor: string
  alertWarningBg: string
  alertWarningBorder: string
  alertInfoColor: string
  alertInfoBg: string
  alertInfoBorder: string
  loginGlow1: string
  loginGlow2: string
  bannerGlow: string
}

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
    bgLayout: '#f3f5f8',
    bgContainer: '#ffffff',
    bgElevated: '#ffffff',
    border: '#e1e6ed',
    borderStrong: '#ced7e2',
    text: 'rgba(15, 23, 42, 0.88)',
    textSecondary: 'rgba(15, 23, 42, 0.64)',
    textTertiary: 'rgba(15, 23, 42, 0.45)',
    fillHover: 'rgba(15, 23, 42, 0.05)',
    mask: 'rgba(15, 23, 42, 0.45)',
    shadowCard: '0 1px 2px rgba(15, 23, 42, 0.04)',
    shadowPop: '0 6px 16px rgba(15, 23, 42, 0.10)',
    shadowAuth: '0 12px 40px rgba(15, 23, 42, 0.10)',
    nodeChildBg: '#e9edf3',
    nodeChildHoverBg: '#dfe5ee',
    alertDangerColor: '#cf1322',
    alertDangerBg: '#fff2f0',
    alertDangerBorder: '#ffccc7',
    alertWarningColor: '#d48806',
    alertWarningBg: '#fffbe6',
    alertWarningBorder: '#ffe58f',
    alertInfoColor: '#245b9e',
    alertInfoBg: '#edf3fa',
    alertInfoBorder: '#b9cde6',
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
    bgContainer: '#172033',
    bgElevated: '#202c42',
    border: '#2d3b54',
    borderStrong: '#3d4f6d',
    text: 'rgba(226, 232, 240, 0.90)',
    textSecondary: 'rgba(203, 213, 225, 0.68)',
    textTertiary: 'rgba(148, 163, 184, 0.58)',
    fillHover: 'rgba(148, 163, 184, 0.12)',
    mask: 'rgba(2, 6, 23, 0.65)',
    shadowCard: 'none',
    shadowPop: '0 8px 24px rgba(2, 6, 23, 0.55)',
    shadowAuth: '0 16px 48px rgba(2, 6, 23, 0.55)',
    nodeChildBg: '#1d283b',
    nodeChildHoverBg: '#27344b',
    alertDangerColor: '#ff7875',
    alertDangerBg: 'rgba(255, 77, 79, 0.12)',
    alertDangerBorder: 'rgba(255, 77, 79, 0.35)',
    alertWarningColor: '#ffd666',
    alertWarningBg: 'rgba(250, 173, 20, 0.12)',
    alertWarningBorder: 'rgba(250, 173, 20, 0.35)',
    alertInfoColor: '#9ab8ff',
    alertInfoBg: 'rgba(122, 162, 247, 0.12)',
    alertInfoBorder: 'rgba(122, 162, 247, 0.40)',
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
  bgContainer: '--v2-bg-container',
  bgElevated: '--v2-bg-elevated',
  border: '--v2-border',
  borderStrong: '--v2-border-strong',
  text: '--v2-text',
  textSecondary: '--v2-text-secondary',
  textTertiary: '--v2-text-tertiary',
  fillHover: '--v2-fill-hover',
  mask: '--v2-mask',
  shadowCard: '--v2-shadow-card',
  shadowPop: '--v2-shadow-pop',
  shadowAuth: '--v2-shadow-auth',
  nodeChildBg: '--v2-node-child-bg',
  nodeChildHoverBg: '--v2-node-child-hover-bg',
  alertDangerColor: '--v2-alert-danger-color',
  alertDangerBg: '--v2-alert-danger-bg',
  alertDangerBorder: '--v2-alert-danger-border',
  alertWarningColor: '--v2-alert-warning-color',
  alertWarningBg: '--v2-alert-warning-bg',
  alertWarningBorder: '--v2-alert-warning-border',
  alertInfoColor: '--v2-alert-info-color',
  alertInfoBg: '--v2-alert-info-bg',
  alertInfoBorder: '--v2-alert-info-border',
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
      // 状态蓝保持独立语义色，不随品牌主题色变化
      colorInfo: mode === 'dark' ? '#4096ff' : '#1677ff',
      colorInfoBg: mode === 'dark' ? 'rgba(64, 150, 255, 0.14)' : '#e6f4ff',
      colorInfoBorder: mode === 'dark' ? 'rgba(64, 150, 255, 0.40)' : '#91caff',
      colorBgLayout: palette.bgLayout,
      colorBgContainer: palette.bgContainer,
      colorBgElevated: palette.bgElevated,
      colorBgMask: palette.mask,
      colorBorder: palette.borderStrong,
      colorBorderSecondary: palette.border,
      colorText: palette.text,
      colorTextSecondary: palette.textSecondary,
      colorTextTertiary: palette.textTertiary,
      borderRadius: 8,
      fontSize: 14,
    },
    components: {
      // 暗色主色较亮，主按钮改用深色文字以满足对比度
      Button: {
        primaryColor: palette.primaryContrast,
      },
      Card: {
        bodyPadding: 20,
        headerPadding: 20,
      },
      Form: {
        itemMarginBottom: 16,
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
        rowHoverBg: palette.fillHover,
        borderColor: palette.border,
      },
    },
  }
}
