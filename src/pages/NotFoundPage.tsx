import { Button, Result } from 'antd'
import { useNavigate } from 'react-router'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div style={{ padding: 48 }}>
      <Result
        status="404"
        title="页面不存在"
        subTitle="你访问的后台页面不存在或已被移除。"
        extra={
          <Button type="primary" onClick={() => navigate('/dashboard', { replace: true })}>
            返回仪表盘
          </Button>
        }
      />
    </div>
  )
}
