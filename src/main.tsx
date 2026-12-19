import { createRoot } from 'react-dom/client'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import 'antd/dist/reset.css'
import './styles.css'
import App from './App'
import { loadRuntimeConfig } from '@/lib/runtime'

// Ant Design 日期组件基于 dayjs，需要同步设置 dayjs 中文语言包
dayjs.locale('zh-cn')

async function bootstrap() {
  await loadRuntimeConfig()
  createRoot(document.getElementById('root')!).render(<App />)
}

bootstrap()
