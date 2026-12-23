import {useEffect, useRef} from 'react'

/**
 * Fundo em vídeo da Pausa em Silêncio: a represa em loop contínuo (60 s com emenda fundida),
 * mudo, cobrindo a tela atrás do player. Fica rodando do momento em que o player abre.
 *
 * - `muted` + `playsInline` permitem tocar sozinho no iOS; se o aparelho recusar (modo de
 *   economia), o vídeo começa no toque de "Tocar" (`kick` muda a cada toque).
 * - Com "reduzir movimento" ligado no sistema, fica só o quadro parado.
 */
export function ScenicVideo({src, poster, kick}: {src: string; poster: string; kick: number}) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (still) { v.pause(); return }
    const play = () => { void v.play().catch(() => { /* recusado: tenta de novo no próximo toque */ }) }
    play()
    const onVisible = () => { if (document.visibilityState === 'visible') play() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [kick])

  return (
    <div className="scenic-video" aria-hidden="true">
      <video
        ref={ref}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
      />
      <div className="scenic-video__shade" />
    </div>
  )
}
