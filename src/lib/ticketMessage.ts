export type TicketMessagePart =
  | { type: 'text'; value: string }
  | { type: 'image'; url: string; alt: string }

/** 仅放行常见位图后缀；不解析 SVG 等可携带主动内容的格式 */
const IMAGE_EXTENSION_RE = /\.(?:png|jpe?g|gif|webp|bmp|avif)$/i
const TRAILING_PUNCTUATION = new Set(['.', ',', ';', ':', '!', '?', ']', '}'])

function parseHttpUrl(raw: string): URL | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname) return null
    return url
  } catch {
    return null
  }
}

/** 拆分链接末尾的标点，避免把句子标点当成图片地址的一部分 */
function splitTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let end = raw.length
  while (end > 0) {
    const char = raw[end - 1]
    if (TRAILING_PUNCTUATION.has(char)) {
      end -= 1
      continue
    }
    if (char === ')') {
      const slice = raw.slice(0, end)
      const opens = (slice.match(/\(/g) || []).length
      const closes = (slice.match(/\)/g) || []).length
      if (closes > opens) {
        end -= 1
        continue
      }
    }
    break
  }
  return { url: raw.slice(0, end), trailing: raw.slice(end) }
}

function isImageUrl(raw: string): boolean {
  const url = parseHttpUrl(raw)
  if (!url) return false
  let pathname = url.pathname
  try {
    pathname = decodeURIComponent(pathname)
  } catch {
    // 保留原始路径继续判断
  }
  return IMAGE_EXTENSION_RE.test(pathname)
}

/**
 * 将工单消息拆分为文本与外链图片片段：
 * - 仅允许 http(s) 协议且路径以常见位图后缀结尾的链接
 * - 支持 Markdown 图片语法 ![说明](https://...)，地址同样需要通过后缀与协议校验
 */
export function parseTicketMessage(content: string): TicketMessagePart[] {
  if (!content) return []
  const parts: TicketMessagePart[] = []
  const appendText = (value: string) => {
    if (!value) return
    const last = parts[parts.length - 1]
    if (last?.type === 'text') {
      last.value += value
    } else {
      parts.push({ type: 'text', value })
    }
  }
  const appendImage = (url: string, alt: string) => {
    parts.push({ type: 'image', url, alt: alt.trim() || '工单图片' })
  }

  const tokenRe =
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"'，。！？；：、）】》]+)/gi
  let cursor = 0
  let match: RegExpExecArray | null
  while ((match = tokenRe.exec(content)) !== null) {
    const start = match.index
    const markdownUrl = match[2]
    if (markdownUrl) {
      const { url, trailing } = splitTrailingPunctuation(markdownUrl)
      if (!isImageUrl(url)) continue
      if (start > cursor) appendText(content.slice(cursor, start))
      appendImage(url, match[1] || '')
      cursor = start + match[0].length
      if (trailing) appendText(trailing)
      continue
    }
    const rawUrl = match[3]
    if (!rawUrl) continue
    const { url, trailing } = splitTrailingPunctuation(rawUrl)
    if (!isImageUrl(url)) continue
    if (start > cursor) appendText(content.slice(cursor, start))
    appendImage(url, '')
    cursor = start + match[0].length - trailing.length
  }
  if (cursor < content.length) appendText(content.slice(cursor))
  return parts.length ? parts : [{ type: 'text', value: content }]
}
