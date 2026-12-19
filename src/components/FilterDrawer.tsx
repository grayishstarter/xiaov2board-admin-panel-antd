import { useState } from 'react'
import {
  App as AntdApp,
  Button,
  DatePicker,
  Divider,
  Drawer,
  Flex,
  Grid,
  Input,
  Select,
} from 'antd'
import { DeleteOutlined, FilterOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { FilterRule } from '@/types/api'

export interface FilterKeyOption {
  label: string
  value: string | number
}

export interface FilterKey {
  key: string
  title: string
  condition: string[]
  type?: 'select' | 'date'
  options?: FilterKeyOption[]
}

interface FilterDrawerProps {
  value: FilterRule[]
  keys: FilterKey[]
  onOk: (filters: FilterRule[]) => void
}

export default function FilterDrawer({ value, keys, onOk }: FilterDrawerProps) {
  const { message } = AntdApp.useApp()
  const screens = Grid.useBreakpoint()
  const isDesktop = screens.lg ?? window.innerWidth >= 992
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<FilterRule[]>([])

  const show = () => {
    setDraft(value.map((item) => ({ ...item })))
    setOpen(true)
  }

  const addCondition = () => {
    if (!keys.length) return
    setDraft((prev) => [
      ...prev,
      { key: keys[0].key, condition: keys[0].condition[0] || '=', value: '' },
    ])
  }

  const removeCondition = (index: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== index))
  }

  const updateCondition = (index: number, patch: Partial<FilterRule>) => {
    setDraft((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const changeKey = (index: number, key: string) => {
    const spec = keys.find((item) => item.key === key)
    updateCondition(index, {
      key,
      condition: spec?.condition[0] || '=',
      value: '',
    })
  }

  const reset = () => {
    setDraft([])
    onOk([])
    setOpen(false)
  }

  const submit = () => {
    if (draft.some((item) => String(item.value ?? '').trim() === '')) {
      message.error('欲检索内容不能为空')
      return
    }
    onOk(draft)
    setOpen(false)
  }

  return (
    <>
      <Button type={value.length > 0 ? 'primary' : 'default'} icon={<FilterOutlined />} onClick={show}>
        过滤器
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="过滤器"
        size={isDesktop ? '35%' : '100%'}
        footer={
          <Flex justify="space-between" align="center" gap={8}>
            <Button danger disabled={!draft.length} onClick={reset}>
              重置
            </Button>
            <Flex gap={8}>
              <Button onClick={() => setOpen(false)}>取消</Button>
              <Button type="primary" onClick={submit}>
                检索
              </Button>
            </Flex>
          </Flex>
        }
      >
        <Flex vertical gap={16}>
          {draft.map((rule, index) => {
            const spec = keys.find((item) => item.key === rule.key) || keys[0]
            return (
              <div key={index}>
                <Divider style={{ marginTop: index === 0 ? 0 : 8 }} titlePlacement="start">
                  <Flex align="center" gap={8}>
                    <span>条件{index + 1}</span>
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={`删除条件${index + 1}`}
                      onClick={() => removeCondition(index)}
                    />
                  </Flex>
                </Divider>
                <Flex vertical gap={12}>
                  <div>
                    <label style={{ display: 'block', marginBottom: 4 }}>字段名</label>
                    <Select
                      style={{ width: '100%' }}
                      aria-label="字段名"
                      value={rule.key}
                      options={keys.map((item) => ({ label: item.title, value: item.key }))}
                      onChange={(nextKey) => changeKey(index, nextKey)}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 4 }}>条件</label>
                    <Select
                      style={{ width: '100%' }}
                      aria-label="条件"
                      value={rule.condition}
                      options={(spec?.condition || []).map((item) => ({ label: item, value: item }))}
                      onChange={(nextCondition) => updateCondition(index, { condition: nextCondition })}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: 4 }}>欲检索内容</label>
                    {spec?.type === 'select' ? (
                      <Select
                        style={{ width: '100%' }}
                        aria-label="欲检索内容"
                        placeholder="请选择值"
                        value={rule.value === '' ? undefined : rule.value}
                        options={(spec.options || []).map((item) => ({
                          label: item.label,
                          value: item.value,
                        }))}
                        onChange={(nextValue) => updateCondition(index, { value: nextValue })}
                      />
                    ) : spec?.type === 'date' ? (
                      <DatePicker
                        style={{ width: '100%' }}
                        aria-label="欲检索内容"
                        showTime={{ defaultValue: dayjs().hour(0).minute(0).second(0) }}
                        value={rule.value ? dayjs(Number(rule.value) * 1000) : null}
                        onChange={(date) =>
                          updateCondition(index, { value: date ? String(date.unix()) : '' })
                        }
                      />
                    ) : (
                      <Input
                        aria-label="欲检索内容"
                        placeholder="值"
                        value={String(rule.value ?? '')}
                        onChange={(event) => updateCondition(index, { value: event.target.value })}
                      />
                    )}
                  </div>
                </Flex>
              </div>
            )
          })}

          <Button type="primary" block icon={<PlusOutlined />} onClick={addCondition}>
            添加条件
          </Button>
        </Flex>
      </Drawer>
    </>
  )
}
