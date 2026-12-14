import { useRef, useState, type CSSProperties } from 'react'
import SkeletonVideo from './SkeletonVideo'

/** Muted inline autoplay where permitted; a real user gesture can start it otherwise. */
export default function HeroBackgroundVideo({ src, poster, autoPlay, showControl, style }: {
  src: string
  poster?: string
  autoPlay: boolean
  showControl: boolean
  style: CSSProperties
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')

  async function togglePlayback() {
    const video = videoRef.current
    if (!video) return
    if (playing) {
      video.pause()
      return
    }
    setError('')
    try {
      if (video.error) video.load()
      // Call play directly in the click handler to preserve browser user activation.
      await video.play()
    } catch (err) {
      if (videoRef.current !== video || (err instanceof DOMException && err.name === 'AbortError')) return
      setPlaying(false)
      setError('Video could not start. Tap Play to retry.')
    }
  }

  return <>
    <SkeletonVideo ref={videoRef} src={src} poster={poster} autoPlay={autoPlay} muted loop playsInline aria-hidden="true" className="size-full object-cover" style={style}
      onPlaying={() => { setPlaying(true); setError('') }}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)}
      onError={() => { setPlaying(false); setError('Video unavailable. Tap Play to retry.') }} />
    {showControl ? <div className="absolute right-4 top-4 z-10 flex max-w-[80%] flex-col items-end gap-2 text-right lg:right-6 lg:top-6">
      <button type="button" onClick={() => void togglePlayback()} className="rounded-[2px] border border-white/50 bg-black/60 px-4 py-2 text-[10px] uppercase tracking-[0.12em] text-white backdrop-blur-sm hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white" aria-label={playing ? 'Pause background video' : 'Play background video'}>{playing ? 'Pause video' : 'Play video'}</button>
      {error ? <p role="status" className="rounded-md bg-black/75 px-3 py-2 text-xs text-white">{error}</p> : null}
    </div> : null}
  </>
}
