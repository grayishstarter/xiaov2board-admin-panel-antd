import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import {
  Alert,
  App as AntdApp,
  Button,
  Flex,
  Form,
  Input,
  Modal,
  Spin,
  Typography,
} from 'antd'
import { LoginOutlined } from '@ant-design/icons'
import { useAuth } from '@/auth/AuthContext'
import { getRuntimeConfig } from '@/lib/runtime'
import { ApiError } from '@/lib/http'
import { forgetPassword, sendEmailVerify } from '@/api/auth'

interface LoginFormValues {
  email: string
  password: string
}

interface ForgotFormValues {
  email: string
  code: string
  password: string
  confirm: string
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { message } = AntdApp.useApp()
  const auth = useAuth()
  const runtime = getRuntimeConfig()
  const [form] = Form.useForm<LoginFormValues>()
  const [forgotForm] = Form.useForm<ForgotFormValues>()

  const [errorMessage, setErrorMessage] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotError, setForgotError] = useState('')
  const [sendingCode, setSendingCode] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const timerRef = useRef<number | null>(null)

  const rawRedirect = searchParams.get('redirect')
  const redirect =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard'

  useEffect(() => {
    document.title = `登录 - ${runtime.title}`
  }, [runtime.title])

  useEffect(() => {
    void auth.restore()
    // 只在首次挂载时恢复会话
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [])

  if (auth.initialized && auth.isAuthenticated) {
    return <Navigate to={redirect} replace />
  }

  if (!auth.initialized) {
    return (
      <Flex align="center" justify="center" style={{ minHeight: '100vh' }}>
        <Spin size="large" />
      </Flex>
    )
  }

  const startCountdown = () => {
    setCountdown(60)
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      setCountdown((value) => {
        if (value <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current)
          timerRef.current = null
          return 0
        }
        return value - 1
      })
    }, 1000)
  }

  const handleSubmit = async (values: LoginFormValues) => {
    setErrorMessage('')
    try {
      await auth.login({ email: values.email.trim(), password: values.password })
      message.success('登录成功')
      navigate(redirect, { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.errors) {
        form.setFields([
          ...(error.errors.email ? [{ name: 'email' as const, errors: error.errors.email }] : []),
          ...(error.errors.password
            ? [{ name: 'password' as const, errors: error.errors.password }]
            : []),
        ])
      }
      setErrorMessage((error as Error)?.message || '登录失败，请稍后重试')
    }
  }

  const openForgot = () => {
    forgotForm.setFieldsValue({
      email: form.getFieldValue('email') || '',
      code: '',
      password: '',
      confirm: '',
    })
    setForgotError('')
    setForgotOpen(true)
  }

  const handleSendCode = async () => {
    const email = String(forgotForm.getFieldValue('email') || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setForgotError('请输入正确的邮箱')
      return
    }
    setSendingCode(true)
    setForgotError('')
    try {
      await sendEmailVerify({ email, isforget: 1 })
      message.success('验证码已发送，请检查邮箱')
      startCountdown()
    } catch (error) {
      setForgotError((error as Error)?.message || '验证码发送失败')
    } finally {
      setSendingCode(false)
    }
  }

  const handleResetPassword = async () => {
    let values: ForgotFormValues
    try {
      values = await forgotForm.validateFields()
    } catch {
      return
    }
    const email = values.email.trim()
    setResetting(true)
    setForgotError('')
    try {
      await forgetPassword({
        email,
        password: values.password,
        email_code: values.code.trim(),
      })
      message.success('密码已重置，请使用新密码登录')
      setForgotOpen(false)
      form.setFieldsValue({ email, password: '' })
    } catch (error) {
      setForgotError((error as Error)?.message || '密码重置失败')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="v2-login-page">
      {runtime.backgroundUrl ? (
        <div
          className="v2-login-background"
          style={{ backgroundImage: `url(${runtime.backgroundUrl})` }}
        />
      ) : null}

      <div className="v2-auth-box">
        <div className="v2-auth-card">
          <div className="v2-auth-main">
            <div className="v2-auth-head">
              <span className="v2-auth-brand">
                {runtime.logo && !logoFailed ? (
                  <img
                    className="v2-auth-logo"
                    src={runtime.logo}
                    alt={runtime.title}
                    width={200}
                    height={72}
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <>
                    <span className="v2-brand-mark v2-auth-mark" aria-hidden="true">
                      {(runtime.title || 'V2Board').trim().charAt(0).toUpperCase()}
                    </span>
                    <span>{runtime.title || 'V2Board'}</span>
                  </>
                )}
              </span>
              <p className="v2-auth-sub">登录到管理中心</p>
            </div>

            <Form<LoginFormValues>
              form={form}
              layout="vertical"
              requiredMark={false}
              initialValues={{ email: '', password: '' }}
              onFinish={handleSubmit}
              disabled={auth.loading}
            >
              <Form.Item
                name="email"
                style={{ marginBottom: 20 }}
                rules={[
                  { required: true, message: '请输入邮箱' },
                  { type: 'email', message: '邮箱格式不正确' },
                ]}
              >
                <Input size="large" placeholder="邮箱" aria-label="邮箱" name="email" spellCheck={false} autoComplete="username" />
              </Form.Item>

              <Form.Item
                name="password"
                style={{ marginBottom: 20 }}
                rules={[
                  { required: true, message: '请输入密码' },
                  { min: 8, message: '密码至少 8 位' },
                ]}
              >
                <Input.Password
                  size="large"
                  placeholder="密码"
                  aria-label="密码"
                  name="password"
                  autoComplete="current-password"
                />
              </Form.Item>

              {errorMessage ? (
                <Alert
                  type="error"
                  showIcon
                  title={errorMessage}
                  style={{ marginBottom: 16 }}
                />
              ) : null}

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={auth.loading}
                icon={<LoginOutlined />}
              >
                登录
              </Button>
            </Form>
          </div>

          <div className="v2-auth-footer">
            <button type="button" onClick={openForgot}>
              忘记密码
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        title="忘记密码"
        okText="重置密码"
        cancelText="取消"
        confirmLoading={resetting}
        onOk={handleResetPassword}
        onCancel={() => setForgotOpen(false)}
        width={460}
        destroyOnHidden
      >
        <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
          通过邮箱验证码重置管理员密码，验证码 5 分钟内有效。也可以在站点目录下执行
          <code>php artisan reset:password 管理员邮箱</code> 找回密码。
        </Typography.Paragraph>
        <Form<ForgotFormValues> form={forgotForm} layout="vertical" requiredMark={false}>
          <Form.Item
            name="email"
            label="邮箱"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '邮箱格式不正确' },
            ]}
          >
            <Input placeholder="admin@example.com" aria-label="找回密码邮箱" name="email" spellCheck={false} autoComplete="username" />
          </Form.Item>
          <Form.Item
            name="code"
            label="邮箱验证码"
            rules={[
              { required: true, message: '请输入验证码' },
              { pattern: /^\d{6}$/, message: '请输入 6 位数字验证码' },
            ]}
          >
            <Flex gap={8}>
              <Input maxLength={6} inputMode="numeric" placeholder="6 位数字验证码" aria-label="邮箱验证码" name="email_code" autoComplete="one-time-code" />
              <Button
                onClick={handleSendCode}
                loading={sendingCode}
                disabled={countdown > 0}
                style={{ flexShrink: 0 }}
              >
                {countdown > 0 ? `${countdown}s 后重发` : '发送验证码'}
              </Button>
            </Flex>
          </Form.Item>
          <Form.Item
            name="password"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 8, message: '新密码至少 8 位' },
            ]}
          >
            <Input.Password placeholder="至少 8 位" aria-label="新密码" name="new_password" autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="确认新密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) return Promise.resolve()
                  return Promise.reject(new Error('两次输入的密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password placeholder="再次输入新密码" aria-label="确认新密码" name="confirm_password" autoComplete="new-password" />
          </Form.Item>
          {forgotError ? <Alert type="error" showIcon title={forgotError} /> : null}
        </Form>
      </Modal>
    </div>
  )
}
