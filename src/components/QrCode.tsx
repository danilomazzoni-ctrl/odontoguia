import {useMemo} from 'react'
import {encode} from 'uqr'

/** QR Code em SVG nítido (sem imagem externa), gerado no próprio aparelho. */
export function QrCode({value, className = '', color = '#1B2236', label}: {value: string; className?: string; color?: string; label: string}) {
  const {path, size} = useMemo(() => {
    const qr = encode(value, {ecc: 'M', border: 0})
    let d = ''
    qr.data.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        if (!row[x]) { x++; continue }
        let run = 1
        while (x + run < row.length && row[x + run]) run++
        d += `M${x} ${y}h${run}v1h-${run}z`
        x += run
      }
    })
    return {path: d, size: qr.size}
  }, [value])

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" role="img" aria-label={label}>
      <path d={path} fill={color} />
    </svg>
  )
}
