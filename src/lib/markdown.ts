import { marked } from 'marked'

marked.setOptions({
  gfm: true,
  breaks: true,
})

/** 将知识库正文（Markdown + HTML）渲染为 HTML，供编辑对照预览使用。 */
export function renderMarkdown(source: string): string {
  if (!source.trim()) return ''
  return marked.parse(source, { async: false }) as string
}
