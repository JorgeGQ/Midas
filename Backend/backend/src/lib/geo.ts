// Clasificación ligera Geo-IP / RIR sin dependencias externas ni consumo extra de RAM (Iteración 4)
export function ipOriginBadge(ip: string): string {
  const clean = ip.trim().split('/')[0]
  if (clean === '127.0.0.1' || clean === '::1' || clean.startsWith('192.168.') || clean.startsWith('10.')) {
    return 'LOCAL'
  }
  if (clean === '148.113.247.81') return 'VPS-CA'
  const firstOctet = Number(clean.split('.')[0])
  if (!Number.isFinite(firstOctet)) return 'IPV6'

  // Bloques frecuentes en tráfico real del VPS
  if (clean.startsWith('201.') || clean.startsWith('187.') || clean.startsWith('189.')) return 'LATAM/MX'
  if (
    clean.startsWith('172.6') ||
    clean.startsWith('172.7') ||
    clean.startsWith('104.1') ||
    clean.startsWith('104.2') ||
    clean.startsWith('162.158.')
  ) {
    return 'CF-EDGE'
  }
  if ([3, 4, 13, 18, 23, 34, 35, 40, 44, 52, 54, 64, 66, 98, 100, 148, 159, 167].includes(firstOctet)) {
    return 'NA/CLOUD'
  }
  if ([5, 31, 37, 45, 46, 62, 77, 78, 79, 80, 81, 82, 85, 88, 89, 91, 95, 185, 193, 194, 195].includes(firstOctet)) {
    return 'EU/RIPE'
  }
  if ([1, 14, 27, 36, 42, 43, 47, 49, 58, 59, 60, 61, 101, 103, 106, 110, 111, 112, 113, 114, 118, 119, 120, 202].includes(firstOctet)) {
    return 'APAC'
  }
  return 'EXT'
}
