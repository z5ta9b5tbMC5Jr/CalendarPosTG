/*!
 * CalendarPosTG — Desenvolvido por: Bypass-dev
 * Licença MIT · https://github.com/z5ta9b5tbMC5Jr/CalendarPosTG
 */

import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import type { CustomEmojiFile } from '@shared/types'
import { useCustomEmoji } from '@/store/customEmoji'

type LottiePlayer = typeof import('lottie-web/build/player/lottie_light').default
let lottiePromise: Promise<LottiePlayer> | null = null
/** O player só é carregado quando aparece o primeiro emoji animado */
const loadLottie = (): Promise<LottiePlayer> => (lottiePromise ??= import('lottie-web/build/player/lottie_light').then((m) => m.default))

function Lottie({ json, play }: { json: string; play: boolean }) {
  const box = useRef<HTMLSpanElement>(null)
  const anim = useRef<ReturnType<LottiePlayer['loadAnimation']> | null>(null)

  useEffect(() => {
    let dead = false
    let data: unknown
    try {
      data = JSON.parse(json)
    } catch {
      return
    }
    void loadLottie().then((lottie) => {
      if (dead || !box.current) return
      anim.current = lottie.loadAnimation({
        container: box.current,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        animationData: data,
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: true
        }
      })
      if (play) anim.current.play()
      else anim.current.goToAndStop(0, true)
    })
    return () => {
      dead = true
      anim.current?.destroy()
      anim.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json])

  useEffect(() => {
    if (!anim.current) return
    if (play) anim.current.play()
    else anim.current.goToAndStop(0, true)
  }, [play])

  return <span ref={box} className="custom-emoji__lottie" />
}

function Media({ file, play }: { file: CustomEmojiFile; play: boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (play) void v.play().catch(() => undefined)
    else {
      v.pause()
      v.currentTime = 0
    }
  }, [play])
  if (file.kind === 'tgs') return <Lottie json={file.data} play={play} />
  if (file.kind === 'webm') return <video ref={video} src={file.data} muted loop playsInline autoPlay={play} />
  return <img src={file.data} alt="" draggable={false} />
}

/**
 * Emoji Premium. Baixa o arquivo só quando fica visível e anima só enquanto
 * está na tela (ou, com `animate="hover"`, ao passar o mouse).
 */
export function CustomEmoji({
  id,
  alt,
  size = 20,
  animate = 'visible',
  skeleton = false,
  className
}: {
  id: string
  alt: string
  size?: number
  animate?: 'visible' | 'hover'
  /** Enquanto carrega, mostra um bloco animado em vez do emoji comum */
  skeleton?: boolean
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const file = useCustomEmoji((s) => s.files[id])
  const want = useCustomEmoji((s) => s.want)
  const [visible, setVisible] = useState(false)
  const [hover, setHover] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      rootMargin: '120px'
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (visible) want(id)
  }, [visible, id, want])

  const play = visible && (animate === 'visible' || hover)
  return (
    <span
      ref={ref}
      className={clsx('custom-emoji', className, !file && 'is-fallback')}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.82) }}
      aria-label={alt}
      onMouseEnter={animate === 'hover' ? () => setHover(true) : undefined}
      onMouseLeave={animate === 'hover' ? () => setHover(false) : undefined}
    >
      {file ? <Media file={file} play={play} /> : skeleton && file === undefined ? <span className="custom-emoji__skeleton" /> : alt}
    </span>
  )
}
