import { useCallback, useEffect, useMemo, useState } from 'react'
import type { TableColumnsType } from 'antd'

export type TableDensity = 'middle' | 'small'

export interface TableColumnOption {
  key: string
  label: string
}

interface TablePrefsState {
  density: TableDensity
  hidden: string[]
}

const STORAGE_PREFIX = 'v2-table-prefs:'

function readPrefs(storageKey: string, validKeys: Set<string>): TablePrefsState {
  const fallback: TablePrefsState = { density: 'middle', hidden: [] }
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<TablePrefsState>
    return {
      density: parsed.density === 'small' ? 'small' : 'middle',
      hidden: Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((key): key is string => typeof key === 'string' && validKeys.has(key))
        : [],
    }
  } catch {
    return fallback
  }
}

/** 列表页表格偏好：密度与列显隐，保存在 localStorage */
export function useTablePrefs(storageKey: string, columnOptions: TableColumnOption[]) {
  const validKeys = useMemo(
    () => new Set(columnOptions.map((item) => item.key)),
    [columnOptions],
  )
  const [state, setState] = useState<TablePrefsState>(() => readPrefs(storageKey, validKeys))

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, JSON.stringify(state))
    } catch {
      // localStorage 不可用时忽略
    }
  }, [storageKey, state])

  const toggleColumn = useCallback(
    (key: string, visible: boolean) => {
      setState((prev) => ({
        ...prev,
        hidden: visible
          ? prev.hidden.filter((item) => item !== key)
          : [...new Set([...prev.hidden, key])],
      }))
    },
    [],
  )

  const setDensity = useCallback((density: TableDensity) => {
    setState((prev) => ({ ...prev, density }))
  }, [])

  const reset = useCallback(() => {
    setState({ density: 'middle', hidden: [] })
  }, [])

  const filterColumns = useCallback(
    <T,>(columns: TableColumnsType<T>): TableColumnsType<T> => {
      if (!state.hidden.length) return columns
      const optional = new Set(columnOptions.map((item) => item.key))
      const hidden = new Set(state.hidden)
      return columns.filter((column, index) => {
        const key = columnKeyOf(column, index)
        if (!optional.has(key)) return true
        return !hidden.has(key)
      })
    },
    [columnOptions, state.hidden],
  )

  return {
    density: state.density,
    hiddenKeys: state.hidden,
    toggleColumn,
    setDensity,
    reset,
    filterColumns,
  }
}

export function columnKeyOf<T>(column: TableColumnsType<T>[number], index: number): string {
  if ('key' in column && column.key !== undefined && column.key !== null) return String(column.key)
  if ('dataIndex' in column) {
    const dataIndex = column.dataIndex
    if (Array.isArray(dataIndex)) return dataIndex.join('.')
    if (dataIndex !== undefined && dataIndex !== null) return String(dataIndex)
  }
  return String(index)
}
