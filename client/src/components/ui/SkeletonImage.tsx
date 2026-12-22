import { useState, type ComponentPropsWithoutRef } from 'react'

type Props = ComponentPropsWithoutRef<'img'>

function ImageRequest({ className = '', onLoad, onError, ...props }: Props) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading')
  return <img {...props} data-media-state={state} className={`${className}${state === 'loading' ? ' aradam-image-loading' : ''}`} onLoad={event => { setState('loaded'); onLoad?.(event) }} onError={event => { setState('error'); onError?.(event) }} />
}

/** Preserve the native image element, sizing and alt text. Remount only the image request on source changes. */
export default function SkeletonImage(props: Props) {
  return <ImageRequest key={`${props.src ?? ''}:${props.srcSet ?? ''}`} {...props} />
}
