import { encode } from 'uqr'

interface Props {
  /** A path of this app. The code carries the whole address, on wherever the app is running. */
  path: string
  label: string
  className?: string
}

/** A QR code drawn here, so what it says is sent nowhere. It keeps the four-module quiet zone. */
export function QrCode({ path, label, className }: Props) {
  const { data, size } = encode(new URL(path, window.location.origin).href, { ecc: 'M', border: 4 })
  const dark = data
    .flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')

  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={`max-w-full ${className ?? ''}`}>
      <rect width={size} height={size} className="fill-card" />
      <path d={dark} className="fill-current" />
    </svg>
  )
}
