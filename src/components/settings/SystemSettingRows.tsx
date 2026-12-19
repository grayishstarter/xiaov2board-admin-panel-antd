import type { ReactNode } from 'react'
import { Form, Input, InputNumber, Select, Switch } from 'antd'

export function SettingRow({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="v2-setting-row">
      <div className="v2-setting-info">
        <div className="v2-setting-title">{title}</div>
        {description ? <div className="v2-setting-desc">{description}</div> : null}
      </div>
      <div className="v2-setting-control">{children}</div>
    </div>
  )
}

export function InputRow({
  name,
  title,
  description,
  placeholder,
  textarea,
  rows,
}: {
  name: string
  title: string
  description?: string
  placeholder?: string
  textarea?: boolean
  rows?: number
}) {
  return (
    <SettingRow title={title} description={description}>
      <Form.Item name={name} noStyle>
        {textarea ? (
          <Input.TextArea
            rows={rows || 4}
            placeholder={placeholder}
            aria-label={title}
            style={{ width: '100%', resize: 'vertical' }}
          />
        ) : (
          <Input placeholder={placeholder} aria-label={title} style={{ width: '100%' }} />
        )}
      </Form.Item>
    </SettingRow>
  )
}

export function NumberRow({
  name,
  title,
  description,
  min,
  max,
  step,
  placeholder,
  suffix,
}: {
  name: string
  title: string
  description?: string
  min?: number
  max?: number
  step?: number
  placeholder?: string
  suffix?: ReactNode
}) {
  return (
    <SettingRow title={title} description={description}>
      <Form.Item name={name} noStyle>
        <InputNumber
          style={{ width: '100%' }}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          suffix={suffix}
          aria-label={title}
        />
      </Form.Item>
    </SettingRow>
  )
}

export function SelectRow({
  name,
  title,
  description,
  options,
  placeholder,
}: {
  name: string
  title: string
  description?: string
  options: Array<{ label: string; value: string | number }>
  placeholder?: string
}) {
  return (
    <SettingRow title={title} description={description}>
      <Form.Item name={name} noStyle>
        <Select options={options} placeholder={placeholder} aria-label={title} style={{ width: '100%' }} />
      </Form.Item>
    </SettingRow>
  )
}

export function SwitchRow({
  name,
  title,
  description,
  numeric,
}: {
  name: string
  title: string
  description?: string
  numeric?: boolean
}) {
  return (
    <SettingRow title={title} description={description}>
      <Form.Item
        name={name}
        valuePropName="checked"
        noStyle
        getValueProps={
          numeric ? (value) => ({ checked: Number(value) === 1 }) : undefined
        }
        getValueFromEvent={
          numeric ? (checked: boolean) => (checked ? 1 : 0) : undefined
        }
      >
        <Switch size="small" aria-label={title} />
      </Form.Item>
    </SettingRow>
  )
}
