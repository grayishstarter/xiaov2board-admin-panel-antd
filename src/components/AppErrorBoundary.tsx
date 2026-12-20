import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button, Result } from 'antd'

interface AppErrorBoundaryProps {
  children: ReactNode
}

interface AppErrorBoundaryState {
  hasError: boolean
}

/** 路由级错误边界：懒加载 chunk 失败或渲染异常时提供重试与刷新入口 */
export default class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('页面渲染异常', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="v2-block">
          <div className="v2-block-content">
            <Result
              status="error"
              title="页面加载失败"
              subTitle="页面资源可能已更新或网络异常，请重试或刷新页面。"
              extra={[
                <Button key="retry" onClick={() => this.setState({ hasError: false })}>
                  重试
                </Button>,
                <Button key="reload" type="primary" onClick={() => window.location.reload()}>
                  刷新页面
                </Button>,
              ]}
            />
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
