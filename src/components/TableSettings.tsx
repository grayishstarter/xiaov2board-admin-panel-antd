import { Button, Checkbox, Divider, Popover, Segmented } from 'antd'
import { ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import type { TableColumnOption, TableDensity } from '@/hooks/useTablePrefs'

interface TableSettingsProps {
  columns: TableColumnOption[]
  hiddenKeys: string[]
  density: TableDensity
  onToggleColumn: (key: string, visible: boolean) => void
  onDensityChange: (density: TableDensity) => void
  onReset: () => void
}

/** 列表工具栏中的表格设置：密度切换与列显隐（本地持久化） */
export default function TableSettings({
  columns,
  hiddenKeys,
  density,
  onToggleColumn,
  onDensityChange,
  onReset,
}: TableSettingsProps) {
  const content = (
    <div className="v2-table-settings">
      <div className="v2-table-settings-row">
        <span className="v2-table-settings-label">表格密度</span>
        <Segmented
          size="small"
          value={density}
          onChange={(value) => onDensityChange(value as TableDensity)}
          options={[
            { label: '标准', value: 'middle' },
            { label: '紧凑', value: 'small' },
          ]}
        />
      </div>
      <Divider style={{ margin: '10px 0' }} />
      <div className="v2-table-settings-row is-top">
        <span className="v2-table-settings-label">显示列</span>
        <div className="v2-table-settings-cols">
          {columns.map((column) => (
            <Checkbox
              key={column.key}
              checked={!hiddenKeys.includes(column.key)}
              onChange={(event) => onToggleColumn(column.key, event.target.checked)}
            >
              {column.label}
            </Checkbox>
          ))}
        </div>
      </div>
      <div className="v2-table-settings-foot">
        <Button type="link" size="small" icon={<ReloadOutlined />} onClick={onReset}>
          恢复默认
        </Button>
      </div>
    </div>
  )

  return (
    <Popover trigger="click" placement="bottomRight" title="表格设置" content={content}>
      <Button
        size="small"
        icon={<SettingOutlined />}
        aria-label="表格设置"
        title="表格设置"
      />
    </Popover>
  )
}
