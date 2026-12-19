import { getData, postData } from '@/lib/http'
import type { AuthData, CheckLoginData, LoginPayload, UserInfo } from '@/types/api'

export function login(payload: LoginPayload) {
  return postData<AuthData>('/passport/auth/login', payload)
}

export function checkLogin() {
  return getData<CheckLoginData>('/user/checkLogin')
}

export function fetchUserInfo() {
  return getData<UserInfo>('/user/info')
}
export function sendEmailVerify(payload: { email: string; isforget: number; recaptcha_data?: string }) {
  return postData<boolean>('/passport/comm/sendEmailVerify', payload)
}

export function forgetPassword(payload: { email: string; password: string; email_code: string }) {
  return postData<boolean>('/passport/auth/forget', payload)
}
