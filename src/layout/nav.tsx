import type { ReactNode } from 'react'
import {
  BarChartOutlined,
  BgColorsOutlined,
  BulbOutlined,
  ClusterOutlined,
  CreditCardOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  NotificationOutlined,
  ShoppingOutlined,
  SlidersOutlined,
  StarOutlined,
  SwapOutlined,
  TagOutlined,
  TeamOutlined,
  ToolOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'

export interface NavItem {
  title: string
  path: string
  icon: ReactNode
  description: string
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/** 菜单分组、顺序与原版后台保持一致。 */
export const navGroups: NavGroup[] = [
  {
    label: '',
    items: [
      {
        title: '仪表盘',
        path: '/dashboard',
        icon: <DashboardOutlined />,
        description: '核心指标、收入趋势与流量排行',
      },
    ],
  },
  {
    label: '设置',
    items: [
      {
        title: '系统配置',
        path: '/settings/system',
        icon: <SlidersOutlined />,
        description: '站点、安全、订阅、佣金与客户端配置',
      },
      {
        title: '支付配置',
        path: '/settings/payment',
        icon: <CreditCardOutlined />,
        description: '支付网关、手续费与回调地址',
      },
      {
        title: '主题配置',
        path: '/settings/theme',
        icon: <BgColorsOutlined />,
        description: '前台主题启用与主题参数',
      },
    ],
  },
  {
    label: '服务器',
    items: [
      {
        title: '节点管理',
        path: '/nodes',
        icon: <ClusterOutlined />,
        description: '多协议节点、在线状态与排序',
      },
      {
        title: '权限组管理',
        path: '/server/group',
        icon: <ToolOutlined />,
        description: '用户与节点的权限分组',
      },
      {
        title: '路由管理',
        path: '/server/route',
        icon: <SwapOutlined />,
        description: '分流、屏蔽与默认出站规则',
      },
    ],
  },
  {
    label: '财务',
    items: [
      {
        title: '订阅管理',
        path: '/plans',
        icon: <ShoppingOutlined />,
        description: '订阅套餐、价格与销售状态',
      },
      {
        title: '订单管理',
        path: '/orders',
        icon: <UnorderedListOutlined />,
        description: '订单流水、补单与佣金状态',
      },
      {
        title: '优惠券管理',
        path: '/coupons',
        icon: <TagOutlined />,
        description: '折扣券、使用限制与批量生成',
      },
      {
        title: '礼品卡管理',
        path: '/giftcards',
        icon: <StarOutlined />,
        description: '余额、时长、流量与套餐卡密',
      },
    ],
  },
  {
    label: '用户',
    items: [
      {
        title: '用户管理',
        path: '/users',
        icon: <TeamOutlined />,
        description: '用户检索、套餐、流量与封禁',
      },
      {
        title: '公告管理',
        path: '/notices',
        icon: <NotificationOutlined />,
        description: '站点公告、显示状态与标签',
      },
      {
        title: '工单管理',
        path: '/tickets',
        icon: <CustomerServiceOutlined />,
        description: '用户工单、回复与关闭',
      },
      {
        title: '知识库管理',
        path: '/knowledge',
        icon: <BulbOutlined />,
        description: '帮助文档、分类与排序',
      },
    ],
  },
  {
    label: '指标',
    items: [
      {
        title: '队列监控',
        path: '/queue',
        icon: <BarChartOutlined />,
        description: 'Horizon 队列、作业量与运行状态',
      },
    ],
  },
]

export const navItems = navGroups.flatMap((group) => group.items)

export function findNavItem(pathname: string): NavItem | undefined {
  return navItems.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
}

/** 当前页面所属分组名，用于顶栏面包屑层级 */
export function findNavGroupLabel(pathname: string): string {
  const group = navGroups.find((entry) =>
    entry.items.some((item) => pathname === item.path || pathname.startsWith(`${item.path}/`)),
  )
  return group?.label || ''
}
