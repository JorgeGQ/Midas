export interface RawTelemetryCandidate {
  ip: string
  host: string
  method: string
  endpoint: string
  code: number
  bytes: number
  requestTime: number
  userAgent: string
  timestamp: string
}

export interface RuleDefinition {
  id: 'R01' | 'R02' | 'R03' | 'R04' | 'R05' | 'R06' | 'R07' | 'R08'
  name: string
  certainty: 'alta' | 'media' | 'info'
  baseScore: number
  autoBlock: boolean
}

export const RULES_CATALOG: Record<RuleDefinition['id'], RuleDefinition> = {
  R01: {
    id: 'R01',
    name: 'Fuerza bruta en autenticación',
    certainty: 'alta',
    baseScore: 0.92,
    autoBlock: true,
  },
  R02: {
    id: 'R02',
    name: 'Escaneo de directorios (404 masivos)',
    certainty: 'alta',
    baseScore: 0.88,
    autoBlock: false,
  },
  R03: {
    id: 'R03',
    name: 'Inyección SQL (SQLi)',
    certainty: 'media',
    baseScore: 0.8,
    autoBlock: false,
  },
  R04: {
    id: 'R04',
    name: 'Cross-Site Scripting (XSS)',
    certainty: 'media',
    baseScore: 0.78,
    autoBlock: false,
  },
  R05: {
    id: 'R05',
    name: 'Path Traversal / Archivos sensibles',
    certainty: 'alta',
    baseScore: 0.9,
    autoBlock: true,
  },
  R06: {
    id: 'R06',
    name: 'Escáner de vulnerabilidades automatizado',
    certainty: 'alta',
    baseScore: 0.92,
    autoBlock: true,
  },
  R07: {
    id: 'R07',
    name: 'Ráfaga anómala de peticiones (Rate Flood)',
    certainty: 'media',
    baseScore: 0.72,
    autoBlock: false,
  },
  R08: {
    id: 'R08',
    name: 'Pico de errores 5xx en el servicio',
    certainty: 'info',
    baseScore: 0.68,
    autoBlock: false,
  },
}

export interface WindowRuleResult {
  ruleIds: RuleDefinition['id'][]
  score: number
  severity: 'normal' | 'alerta' | 'critico'
  explanation: string
  autoBlock: boolean
  vector: string
}

// Filtros de supresión de ruido (Whitelisting / Suppression Rules):
// Recursos estáticos de Nginx, healthchecks y crawlers benignos verificados
const STATIC_ASSET_REGEX =
  /^\/(assets|_next|brand|static|images|fonts)\/|\.(css|js|mjs|map|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf)(\?.*)?$/i
const BENIGN_QUERY_PARAM_REGEX =
  /^[a-z0-9/_-]+\?((utm_[a-z]+|fbclid|gclid|ref|page|limit|cursor|sort|tab|theme|lang|midas_verify|v|t)=[^&'<>;]*&?)+$/i
const BENIGN_CRAWLER_UA_REGEX =
  /(googlebot|bingbot|duckduckbot|slurp|baiduspider|yandexbot|facebot|facebookexternalhit|twitterbot|linkedinbot|applebot|uptimerobot|pingdom|statuscake)/i

const LOGIN_ROUTE_REGEX = /\/(login|signin|auth|session|admin|wp-login\.php|api\/users\/login)/i
const SQLI_REGEX =
  /(union\s+(all\s+)?select|select\s+.*\s+from|'\s*or\s*['1]\s*=\s*['1]|"\s*or\s*["1]\s*=\s*["1]|sleep\s*\(\s*\d+|benchmark\s*\(|information_schema|waitfor\s+delay|pg_sleep)/i
const XSS_REGEX =
  /(<script|%3cscript|javascript:|onerror\s*=|onload\s*=|onmouseover\s*=|alert\s*\(|document\.cookie)/i
const SENSITIVE_PATH_REGEX =
  /(\.\.\/|\.\.%2f|\/\.env|\/\.git|wp-admin|wp-config|\/etc\/passwd|\/etc\/shadow|phpmyadmin|vendor\/phpunit|actuator\/env|\/sdk\/weblanguage|jmxinvokerservlet)/i
const SCANNER_UA_REGEX =
  /(sqlmap|nikto|nuclei|ffuf|gobuster|masscan|zgrab|nmap|dirbuster|censysinspect|acunetix|nessus|wfuzz|hydra)/i
const BINARY_PROBE_REGEX = /(\\x[0-9a-f]{2}|^gh0st|^pri\s+\*\s+http)/i

export function isBenignNoiseEvent(endpoint: string, userAgent = ''): boolean {
  if (STATIC_ASSET_REGEX.test(endpoint)) return true
  if (BENIGN_QUERY_PARAM_REGEX.test(endpoint)) return true
  if (
    BENIGN_CRAWLER_UA_REGEX.test(userAgent) &&
    !SENSITIVE_PATH_REGEX.test(endpoint) &&
    !SQLI_REGEX.test(endpoint) &&
    !XSS_REGEX.test(endpoint)
  ) {
    return true
  }
  return false
}

export function evaluateSingleEventRules(event: RawTelemetryCandidate): {
  ruleIds: RuleDefinition['id'][]
  explanations: string[]
} {
  const hits: RuleDefinition['id'][] = []
  const explanations: string[] = []
  const uri = decodeURIComponentSafe(event.endpoint)
  const ua = event.userAgent || ''

  // Suprimir falsos positivos en recursos estáticos o query params benignos
  if (isBenignNoiseEvent(uri, ua)) {
    return { ruleIds: [], explanations: [] }
  }

  if (SQLI_REGEX.test(uri)) {
    hits.push('R03')
    explanations.push(`Firma SQLi detectada en URI "${event.endpoint.slice(0, 80)}"`)
  }
  if (XSS_REGEX.test(uri)) {
    hits.push('R04')
    explanations.push(`Payload XSS detectado en URI "${event.endpoint.slice(0, 80)}"`)
  }
  if (SENSITIVE_PATH_REGEX.test(uri)) {
    hits.push('R05')
    explanations.push(
      `Intento de acceso a ruta sensible o traversal "${event.endpoint.slice(0, 80)}"`,
    )
  }
  if (SCANNER_UA_REGEX.test(ua) || BINARY_PROBE_REGEX.test(event.endpoint)) {
    hits.push('R06')
    explanations.push(
      `Huella de herramienta de escaneo o sonda binaria (${ua !== '-' ? ua.slice(0, 50) : 'payload binario'})`,
    )
  }

  return { ruleIds: hits, explanations }
}

export function evaluateWindowRules(
  events: RawTelemetryCandidate[],
  options: {
    threshold?: number
    bruteForceLimit?: number
    scan404Limit?: number
    burstReqPerWindow?: number
    error5xxLimit?: number
    isInternalOrAllowlisted?: boolean
  } = {},
): WindowRuleResult {
  const threshold = options.threshold ?? 0.85
  const bruteForceLimit = options.bruteForceLimit ?? 10
  const scan404Limit = options.scan404Limit ?? 30
  const burstReqPerWindow = options.burstReqPerWindow ?? 90
  const error5xxLimit = options.error5xxLimit ?? 10

  const hitSet = new Set<RuleDefinition['id']>()
  const reasons: string[] = []

  // Filtrar peticiones estáticas normales de Nginx para no inflar contadores de ráfaga
  const nonStaticEvents = events.filter((ev) => !STATIC_ASSET_REGEX.test(ev.endpoint))

  // Evaluar firmas individuales (R03, R04, R05, R06)
  for (const ev of nonStaticEvents) {
    const single = evaluateSingleEventRules(ev)
    for (const r of single.ruleIds) hitSet.add(r)
    for (const exp of single.explanations) {
      if (reasons.length < 3 && !reasons.includes(exp)) reasons.push(exp)
    }
  }

  // R01: Fuerza bruta (>= 10 respuestas 401/403 en rutas de login en 60 s).
  // Suprimir si proviene de una IP interna/allowlist para evitar falsos positivos por errores de contraseña internos.
  if (!options.isInternalOrAllowlisted) {
    const authFailures = nonStaticEvents.filter(
      (e) => (e.code === 401 || e.code === 403) && LOGIN_ROUTE_REGEX.test(e.endpoint),
    )
    if (authFailures.length >= bruteForceLimit) {
      hitSet.add('R01')
      reasons.unshift(
        `R01 Fuerza bruta: ${authFailures.length} respuestas ${authFailures[0]?.code ?? 401} en rutas de autenticación en 60 s`,
      )
    }
  }

  // R02: Escaneo (>= 30 respuestas 404 distintas de la misma IP en 60 s)
  const notFoundPaths = new Set(
    nonStaticEvents.filter((e) => e.code === 404).map((e) => e.endpoint.split('?')[0]),
  )
  if (notFoundPaths.size >= scan404Limit) {
    hitSet.add('R02')
    reasons.unshift(
      `R02 Escaneo de rutas: ${notFoundPaths.size} rutas distintas devolvieron HTTP 404 en 60 s`,
    )
  }

  // R07: Ráfaga (> N req dinámicas en ventana de 60 s)
  if (nonStaticEvents.length >= burstReqPerWindow) {
    hitSet.add('R07')
    reasons.push(
      `R07 Ráfaga de tráfico: ${nonStaticEvents.length} peticiones dinámicas en 60 s (${(nonStaticEvents.length / 60).toFixed(1)} req/s)`,
    )
  }

  // R08: Picos de 5xx en el sistema
  const serverErrors = nonStaticEvents.filter((e) => e.code >= 500 && e.code <= 599)
  if (serverErrors.length >= error5xxLimit) {
    hitSet.add('R08')
    reasons.push(
      `R08 Degradación de servicio: ${serverErrors.length} respuestas HTTP 5xx registradas en 60 s`,
    )
  }

  const ruleIds = Array.from(hitSet)
  if (ruleIds.length === 0) {
    return {
      ruleIds: [],
      score: 0.08,
      severity: 'normal',
      explanation: 'Tráfico HTTP dentro de los parámetros operativos normales.',
      autoBlock: false,
      vector: 'Tráfico HTTP',
    }
  }

  let maxScore = 0.08
  let autoBlock = false
  let primaryRule = RULES_CATALOG[ruleIds[0]]

  for (const id of ruleIds) {
    const def = RULES_CATALOG[id]
    if (def.baseScore > maxScore) {
      maxScore = def.baseScore
      primaryRule = def
    }
    if (def.autoBlock) autoBlock = true
  }

  // Si hay múltiples reglas combinadas (ej. R03 + R06), elevar ligeramente el score
  if (ruleIds.length >= 2 && maxScore < 0.88) {
    maxScore = Math.min(0.95, Number((maxScore + 0.06).toFixed(2)))
  }

  // Si es una IP interna o allowlisted, limitar severidad máxima a 'alerta' (nunca crítico)
  if (options.isInternalOrAllowlisted && maxScore >= threshold) {
    maxScore = Number((threshold - 0.05).toFixed(2))
    autoBlock = false
  }

  // Nuevos umbrales calibrados: Normal < 0.65 | Alerta 0.65 - 0.85 | Crítico >= 0.85
  const severity: 'normal' | 'alerta' | 'critico' =
    maxScore >= threshold ? 'critico' : maxScore >= 0.65 ? 'alerta' : 'normal'

  return {
    ruleIds,
    score: maxScore,
    severity,
    explanation: reasons.join(' · ') || `${primaryRule.id}: ${primaryRule.name}`,
    autoBlock,
    vector: `${primaryRule.name} (${ruleIds.join(', ')})`,
  }
}

function decodeURIComponentSafe(str: string): string {
  try {
    return decodeURIComponent(str)
  } catch {
    return str
  }
}
