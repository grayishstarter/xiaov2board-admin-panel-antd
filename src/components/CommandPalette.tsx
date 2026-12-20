import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Input, Modal } from 'antd'
import { EnterOutlined, SearchOutlined } from '@ant-design/icons'
import { navGroups } from '@/layout/nav'

interface CommandItem {
  path: string
  title: string
  group: string
  description: string
  icon: React.ReactNode
}

const commands: CommandItem[] = navGroups.flatMap((group) =>
  group.items.map((item) => ({
    path: item.path,
    title: item.title,
    group: group.label || '概览',
    description: item.description,
    icon: item.icon,
  })),
)

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

/** 全局页面搜索（Ctrl / ⌘ + K），仅基于前端路由表，不请求接口 */
export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement | null>(null)

  const items = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return commands
    return commands.filter((item) =>
      `${item.title} ${item.description} ${item.group} ${item.path}`.toLowerCase().includes(keyword),
    )
  }, [query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
    }
  }, [open])

  useEffect(() => {
    setActive(0)
  }, [query])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('.is-active')
    el?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (item: CommandItem) => {
    onClose()
    navigate(item.path)
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      centered
      destroyOnHidden
      title={null}
      styles={{ body: { padding: 0 } }}
    >
      <div className="v2-cmd">
        <div className="v2-cmd-input">
          <SearchOutlined />
          <Input
            autoFocus
            variant="borderless"
            size="large"
            placeholder="搜索页面或功能…"
            aria-label="搜索页面或功能"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((value) => Math.min(value + 1, Math.max(items.length - 1, 0)))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((value) => Math.max(value - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const item = items[active]
                if (item) choose(item)
              }
            }}
          />
          <kbd className="v2-cmd-kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="v2-cmd-list" role="listbox" aria-label="可跳转页面">
          {items.length ? (
            items.map((item, index) => (
              <button
                key={item.path}
                type="button"
                role="option"
                aria-selected={index === active}
                className={`v2-cmd-item${index === active ? ' is-active' : ''}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(item)}
              >
                <span className="v2-cmd-icon">{item.icon}</span>
                <span className="v2-cmd-text">
                  <span className="v2-cmd-title">{item.title}</span>
                  <span className="v2-cmd-desc">
                    {item.group} · {item.description}
                  </span>
                </span>
                <EnterOutlined className="v2-cmd-enter" />
              </button>
            ))
          ) : (
            <div className="v2-cmd-empty">没有找到匹配的页面</div>
          )}
        </div>
        <div className="v2-cmd-foot">
          <span>↑ ↓ 选择</span>
          <span>Enter 打开</span>
          <span>Esc 关闭</span>
        </div>
      </div>
    </Modal>
  )
}
