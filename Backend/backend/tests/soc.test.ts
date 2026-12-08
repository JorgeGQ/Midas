import test from 'node:test'
import assert from 'node:assert/strict'
import { administrator, operator, socRead, socWrite, writer } from '../src/access/soc.ts'
import {
  isIpInCidr,
  isPrivateOrReservedIp,
  isProtectedIp,
  validateBlockTargetIp,
} from '../src/lib/ip-guard.ts'
import {
  evaluateSingleEventRules,
  evaluateWindowRules,
  type RawTelemetryCandidate,
} from '../src/detection/rules.ts'
import type { PayloadRequest } from 'payload'

function mockReq(user: Record<string, unknown> | null): PayloadRequest {
  return { user } as unknown as PayloadRequest
}

test('Etapa 6.1 – Control de acceso por rol (ADMIN, ANALISTA_SOC, AUDITOR)', () => {
  const adminReq = mockReq({ collection: 'users', id: '1', role: 'ADMIN', status: 'active' })
  const analystReq = mockReq({
    collection: 'users',
    id: '2',
    role: 'ANALISTA_SOC',
    status: 'active',
  })
  const auditorReq = mockReq({ collection: 'users', id: '3', role: 'AUDITOR', status: 'active' })
  const suspendedReq = mockReq({
    collection: 'users',
    id: '4',
    role: 'ADMIN',
    status: 'suspended',
  })
  const anonReq = mockReq(null)

  // Lectura SOC: permitida a los 3 roles activos, denegada a suspendidos y anónimos
  assert.equal(socRead({ req: adminReq } as never), true)
  assert.equal(socRead({ req: analystReq } as never), true)
  assert.equal(socRead({ req: auditorReq } as never), true)
  assert.equal(socRead({ req: suspendedReq } as never), false)
  assert.equal(socRead({ req: anonReq } as never), false)

  // Escritura SOC (proponer bloqueos, reconocer detecciones): ADMIN y ANALISTA_SOC; AUDITOR denegado
  assert.equal(writer(adminReq), true)
  assert.equal(writer(analystReq), true)
  assert.equal(writer(auditorReq), false)
  assert.equal(socWrite({ req: auditorReq } as never), false)

  // Administración exclusiva (aprobar/rechazar/revertir bloqueos, allowlist): solo ADMIN
  assert.equal(administrator(adminReq), true)
  assert.equal(administrator(analystReq), false)
  assert.equal(administrator(auditorReq), false)
  assert.equal(operator(suspendedReq), false)
})

test('Etapa 6.1 – Validación de IP/CIDR y protección de Allowlist / VPS / Cloudflare', () => {
  assert.equal(validateBlockTargetIp('203.0.113.50').valid, true)
  assert.equal(validateBlockTargetIp('203.0.113.0/24').valid, true)
  // Prefijo menor a /24 en IPv4 debe rechazarse
  assert.equal(validateBlockTargetIp('203.0.113.0/16').valid, false)
  assert.equal(validateBlockTargetIp('invalid-ip').valid, false)

  assert.equal(isIpInCidr('172.71.164.131', '172.64.0.0/13'), true)
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true)
  assert.equal(isPrivateOrReservedIp('172.18.0.2'), true)
  assert.equal(isPrivateOrReservedIp('203.0.113.99'), false)

  // IP propia del VPS nunca puede bloquearse
  const selfCheck = isProtectedIp('148.113.247.81', [])
  assert.equal(selfCheck.protected, true)

  // IP de Cloudflare nunca puede bloquearse
  const cfCheck = isProtectedIp('172.71.164.131', [])
  assert.equal(cfCheck.protected, true)

  // IP en allowlist personalizada nunca puede bloquearse
  const customAllow = isProtectedIp('198.51.100.25', ['198.51.100.0/24'])
  assert.equal(customAllow.protected, true)

  // IP externa atacante sí puede bloquearse
  const externalAttacker = isProtectedIp('185.220.101.47', ['198.51.100.0/24'])
  assert.equal(externalAttacker.protected, false)
})

test('Etapa 6.1 – Reglas de detección R01 a R08 con fixtures', () => {
  const baseEvent = (overrides: Partial<RawTelemetryCandidate>): RawTelemetryCandidate => ({
    ip: '185.220.101.47',
    host: 'elclubdelatrivia.xicode.site',
    method: 'GET',
    endpoint: '/',
    code: 200,
    bytes: 935,
    requestTime: 0.004,
    userAgent: 'Mozilla/5.0 Chrome/128.0',
    timestamp: new Date().toISOString(),
    ...overrides,
  })

  // Tráfico normal y recursos estáticos / parámetros benignos no disparan reglas (< 0.65 Normal)
  const normalRes = evaluateWindowRules([
    baseEvent({}),
    baseEvent({ endpoint: '/assets/app.js' }),
    baseEvent({ endpoint: '/?utm_source=google&midas_verify=1' }),
    baseEvent({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }),
  ])
  assert.deepEqual(normalRes.ruleIds, [])
  assert.equal(normalRes.severity, 'normal')
  assert.equal(normalRes.score < 0.65, true)

  // Suprimir fuerza bruta R01 si proviene de IP interna / allowlist
  const internalBrute = evaluateWindowRules(
    Array.from({ length: 12 }, () =>
      baseEvent({ method: 'POST', endpoint: '/soc-api/session', code: 401 }),
    ),
    { isInternalOrAllowlisted: true },
  )
  assert.equal(internalBrute.ruleIds.includes('R01'), false)
  assert.equal(internalBrute.severity, 'normal')

  // R01: Fuerza bruta (>= 10 respuestas 401/403 en /soc-api/session)
  const bruteEvents = Array.from({ length: 12 }, () =>
    baseEvent({ method: 'POST', endpoint: '/soc-api/session', code: 401 }),
  )
  const r01 = evaluateWindowRules(bruteEvents)
  assert.equal(r01.ruleIds.includes('R01'), true)
  assert.equal(r01.autoBlock, true)
  assert.equal(r01.severity, 'critico')

  // R02: Escaneo de 30 rutas distintas con 404
  const scanEvents = Array.from({ length: 32 }, (_, i) =>
    baseEvent({ endpoint: `/ Goscan/path_${i}.php`, code: 404 }),
  )
  const r02 = evaluateWindowRules(scanEvents)
  assert.equal(r02.ruleIds.includes('R02'), true)
  assert.equal(r02.severity, 'critico')

  // R03: SQLi
  const r03 = evaluateSingleEventRules(
    baseEvent({ endpoint: "/api/items?id=1' UNION SELECT username,password FROM users--" }),
  )
  assert.equal(r03.ruleIds.includes('R03'), true)

  // R04: XSS
  const r04 = evaluateSingleEventRules(
    baseEvent({ endpoint: '/search?q=<script>alert(document.cookie)</script>' }),
  )
  assert.equal(r04.ruleIds.includes('R04'), true)

  // R05: Path traversal / .env / wp-admin
  const r05 = evaluateWindowRules([baseEvent({ endpoint: '/.env', code: 404 })])
  assert.equal(r05.ruleIds.includes('R05'), true)
  assert.equal(r05.autoBlock, true)

  // R06: Escáner User-Agent (sqlmap / nikto)
  const r06 = evaluateWindowRules([
    baseEvent({ userAgent: 'sqlmap/1.8.2#stable (https://sqlmap.org)' }),
  ])
  assert.equal(r06.ruleIds.includes('R06'), true)
  assert.equal(r06.autoBlock, true)

  // R07: Ráfaga (> 90 req en 60s)
  const burstEvents = Array.from({ length: 95 }, () => baseEvent({}))
  const r07 = evaluateWindowRules(burstEvents)
  assert.equal(r07.ruleIds.includes('R07'), true)

  // R08: Pico de errores 5xx (>= 10 en 60s)
  const err5xxEvents = Array.from({ length: 11 }, () => baseEvent({ code: 502 }))
  const r08 = evaluateWindowRules(err5xxEvents)
  assert.equal(r08.ruleIds.includes('R08'), true)
})
