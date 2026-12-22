import { useState, type ComponentPropsWithRef } from 'react'

type Props = ComponentPropsWithRef<'video'>

function VideoRequest({ className = '', poster, onLoadedData, onError, ...props }: Props) {
  const [loading, setLoading] = useState(true)
  return <video {...props} data-media-state={loading ? (poster ? 'poster' : 'loading') : 'loaded'} poster={poster} className={`${className}${loading && !poster ? ' aradam-image-loading' : ''}`} onLoadedData={event => { setLoading(false); onLoadedData?.(event) }} onError={event => { setLoading(false); onError?.(event) }} />
}

/** Keep the configured poster visible; use a skeleton only if no poster is supplied. */
export default function SkeletonVideo(props: Props) {
  return <VideoRequest key={props.src ?? ''} {...props} />
}
