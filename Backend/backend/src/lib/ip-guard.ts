import { isIP } from 'net'

// Rangos públicos de Cloudflare IPv4 para evitar bloquear el proxy inverso
export const CLOUDFLARE_IPV4_CIDRS = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
]

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  let num = 0
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null
    const val = Number(part)
    if (val < 0 || val > 255) return null
    num = ((num << 8) | val) >>> 0
  }
  return num >>> 0
}

export function isIpInCidr(ip: string, cidrOrIp: string): boolean {
  const cleanTarget = ip.trim().toLowerCase()
  const cleanRule = cidrOrIp.trim().toLowerCase()
  if (!cleanTarget || !cleanRule) return false
  if (cleanTarget === cleanRule) return true

  if (!cleanRule.includes('/')) {
    return cleanTarget === cleanRule
  }

  const [subnet, prefixStr] = cleanRule.split('/')
  const prefix = Number(prefixStr)
  const targetInt = ipv4ToInt(cleanTarget)
  const subnetInt = ipv4ToInt(subnet)

  if (targetInt !== null && subnetInt !== null && prefix >= 0 && prefix <= 32) {
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0
    return (targetInt & mask) >>> 0 === (subnetInt & mask) >>> 0
  }

  return false
}

export function validateBlockTargetIp(value: string): { valid: boolean; error?: string } {
  const raw = value.trim()
  if (!raw) return { valid: false, error: 'La dirección IP o CIDR es obligatoria.' }

  if (raw.includes('/')) {
    const [addr, prefixStr] = raw.split('/')
    const version = isIP(addr)
    const prefix = Number(prefixStr)
    if (version === 4) {
      if (!Number.isInteger(prefix) || prefix < 24 || prefix > 32) {
        return {
          valid: false,
          error: 'En IPv4 el prefijo CIDR para bloqueo debe estar entre /24 y /32.',
        }
      }
      return { valid: true }
    }
    if (version === 6) {
      if (!Number.isInteger(prefix) || prefix < 64 || prefix > 128) {
        return {
          valid: false,
          error: 'En IPv6 el prefijo CIDR para bloqueo debe estar entre /64 y /128.',
        }
      }
      return { valid: true }
    }
    return { valid: false, error: 'Formato CIDR no válido.' }
  }

  const version = isIP(raw)
  if (version === 0) {
    return { valid: false, error: 'Introduce una dirección IPv4, IPv6 o CIDR válido.' }
  }
  return { valid: true }
}

export function isPrivateOrReservedIp(ipOrCidr: string): boolean {
  const addr = ipOrCidr.split('/')[0].trim().toLowerCase()
  if (
    addr === 'localhost' ||
    addr === '::1' ||
    addr === '0.0.0.0' ||
    addr.startsWith('fe80:') ||
    addr.startsWith('fc00:') ||
    addr.startsWith('fd00:')
  ) {
    return true
  }

  const PrivateCidrs = [
    '127.0.0.0/8',
    '10.0.0.0/8',
    '172.16.0.0/12',
    '192.168.0.0/16',
    '169.254.0.0/16',
    '100.64.0.0/10',
  ]
  return PrivateCidrs.some((cidr) => isIpInCidr(addr, cidr))
}

export function isProtectedIp(
  ipOrCidr: string,
  allowlistEntries: string[] = [],
  selfIpsEnv = process.env.MIDAS_SELF_IPS || '148.113.247.81,127.0.0.1',
): { protected: boolean; reason?: string } {
  const addr = ipOrCidr.split('/')[0].trim()

  if (isPrivateOrReservedIp(addr)) {
    return {
      protected: true,
      reason: 'No se permite bloquear direcciones IP privadas, loopback o de la red Docker.',
    }
  }

  const selfIps = selfIpsEnv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (selfIps.some((selfIp) => isIpInCidr(addr, selfIp))) {
    return {
      protected: true,
      reason: 'No se permite bloquear la IP propia del VPS ni de administración (MIDAS_SELF_IPS).',
    }
  }

  if (CLOUDFLARE_IPV4_CIDRS.some((cidr) => isIpInCidr(addr, cidr))) {
    return {
      protected: true,
      reason: 'La dirección pertenece a un nodo proxy de Cloudflare y está protegida.',
    }
  }

  for (const entry of allowlistEntries) {
    if (isIpInCidr(addr, entry)) {
      return {
        protected: true,
        reason: `La dirección ${addr} está protegida en la lista blanca (allowlist: ${entry}).`,
      }
    }
  }

  return { protected: false }
}
