import { useMemo, useState } from 'react'
import { Image, Skeleton } from 'antd'
import { parseTicketMessage } from '@/lib/ticketMessage'

function TicketMessageImage({ url, alt }: { url: string; alt: string }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading')

  if (status === 'failed') {
    return (
      <a
        className="v2-ticket-image-fallback"
        href={url}
        target="_blank"
        rel="noreferrer"
        title={url}
      >
        图片加载失败，点击打开：{url}
      </a>
    )
  }

  return (
    <span className={`v2-ticket-image-wrap${status === 'loaded' ? ' is-loaded' : ''}`}>
      {status === 'loading' ? (
        <span className="v2-ticket-image-placeholder" role="status" aria-label="图片加载中">
          <Skeleton.Image active style={{ width: 160, height: 120, maxWidth: '100%' }} />
        </span>
      ) : null}
      <span className="v2-ticket-image-preview">
        <Image
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          preview={{ mask: '点击预览' }}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('failed')}
          styles={{
            root: { display: 'block', maxWidth: '100%' },
            image: {
              display: 'block',
              maxWidth: '100%',
              maxHeight: 320,
              objectFit: 'contain',
              borderRadius: 8,
              cursor: 'zoom-in',
            },
          }}
        />
      </span>
    </span>
  )
}

export default function TicketMessageContent({ content }: { content: string }) {
  const parts = useMemo(() => parseTicketMessage(content), [content])
  return (
    <>
      {parts.map((part, index) =>
        part.type === 'image' ? (
          <TicketMessageImage key={`${part.url}-${index}`} url={part.url} alt={part.alt} />
        ) : (
          <span key={`text-${index}`}>{part.value}</span>
        ),
      )}
    </>
  )
}
