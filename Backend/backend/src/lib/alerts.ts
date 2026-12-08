import 'server-only'
import nodemailer from 'nodemailer'
import { getPayloadClient } from '@/lib/payload'

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export interface AlertDispatchInput {
  detectionId: string
  systemId: string
  systemName: string
  systemHost: string
  ip: string
  severity: 'normal' | 'alerta' | 'critico'
  finalScore: number
  explanation: string
  ruleIds?: string[]
}

export function buildBrutalistAlertHtml(input: AlertDispatchInput, panelUrl: string): string {
  const sevLabel = input.severity === 'critico' ? 'CRÍTICO' : 'ALERTA'
  const accentColor = input.severity === 'critico' ? '#E11D48' : '#d97706'
  const safeName = escapeHtml(input.systemName)
  const safeHost = escapeHtml(input.systemHost)
  const safeIp = escapeHtml(input.ip)
  // Dejar solo el motivo principal sin texto extra largo
  const shortReason = escapeHtml(input.explanation.split(' · Isolation Forest')[0])
  const scorePct = Math.max(5, Math.min(100, Math.round(input.finalScore * 100)))
  const safeScore = input.finalScore.toFixed(2)
  const safeUrl = escapeHtml(panelUrl)

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Alerta ${sevLabel} · ${safeName}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#f5f6f8;font-family:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#17202f;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background-color:#ffffff;border:2px solid #000000;border-radius:18px;box-shadow:3px 3px 0px #000000;overflow:hidden;border-collapse:separate;">
    <tr>
      <td style="padding:22px;">
        <!-- Encabezado directo: Logo + Sistema + Estado -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px;">
          <tr>
            <td width="44" valign="middle" style="padding-right:12px;">
              <img src="${safeUrl}/brand/midas-bee-light.png" alt="MIDAS" width="40" height="40" style="display:block;border:2px solid #000000;border-radius:10px;background:#f4f6f9;padding:2px;" />
            </td>
            <td valign="middle">
              <div style="font-size:18px;font-weight:800;color:#17202f;line-height:1.2;">
                ${safeName}
              </div>
              <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;color:#727b89;margin-top:2px;">
                ${safeHost}
              </div>
            </td>
            <td align="right" valign="middle">
              <span style="display:inline-block;background-color:${accentColor};color:#ffffff;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10px;font-weight:800;padding:4px 10px;border:2px solid #000000;border-radius:30px;">
                ${sevLabel}
              </span>
            </td>
          </tr>
        </table>

        <!-- IP y Score en 2 cajas limpias -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0;margin-bottom:10px;">
          <tr>
            <td width="48%" valign="top" style="border:2px solid #000000;border-radius:12px;background-color:#fafbfc;padding:10px 12px;">
              <div style="font-size:9px;font-weight:800;color:#727b89;text-transform:uppercase;">IP</div>
              <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;font-weight:800;color:#E11D48;margin-top:3px;">
                ${safeIp}
              </div>
            </td>
            <td width="4%"></td>
            <td width="48%" valign="top" style="border:2px solid #000000;border-radius:12px;background-color:#fafbfc;padding:10px 12px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:9px;font-weight:800;color:#727b89;text-transform:uppercase;">SCORE</td>
                  <td align="right" style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;font-weight:800;color:#17202f;">
                    ${safeScore}
                  </td>
                </tr>
              </table>
              <div style="margin-top:6px;width:100%;height:7px;background-color:#e5e7eb;border:1.5px solid #000000;border-radius:99px;overflow:hidden;">
                <div style="width:${scorePct}%;height:100%;background-color:${accentColor};"></div>
              </div>
            </td>
          </tr>
        </table>

        <!-- Motivo corto -->
        <div style="border:2px solid #000000;border-radius:12px;background-color:#fff1f2;padding:11px 13px;">
          <div style="font-size:9px;font-weight:800;color:#9f1239;text-transform:uppercase;">MOTIVO</div>
          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:11px;line-height:1.5;color:#17202f;margin-top:3px;">
            ${shortReason}
          </div>
        </div>

        <!-- Botón único -->
        <div style="margin-top:18px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;background-color:#183e5b;color:#ffffff;text-decoration:none;font-size:12px;font-weight:800;padding:10px 22px;border:2px solid #000000;border-radius:30px;box-shadow:3px 3px 0px #000000;">
            Abrir MIDAS &rarr;
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="border-top:2px solid #000000;background-color:#f4f6f9;padding:8px 16px;text-align:center;font-size:10px;color:#727b89;">
        Correo automático (no-reply@xicode.site) · No responder
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function dispatchDetectionAlert(input: AlertDispatchInput): Promise<void> {
  if (input.severity === 'normal') return

  const payload = await getPayloadClient()

  // Deduplicación: máximo 1 alerta por IP + sistema cada 15 minutos (Etapa 5.2)
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  // overrideAccess: true documentado (Regla 3): despacho interno de alertas de seguridad
  const recent = await payload.find({
    collection: 'notifications',
    overrideAccess: true,
    where: {
      and: [
        { system: { equals: input.systemId } },
        { ip: { equals: input.ip } },
        { sentAt: { greater_than_equal: fifteenMinsAgo } },
      ],
    },
    limit: 1,
    depth: 0,
  })
  if (recent.totalDocs > 0) {
    return
  }

  const operators = await payload.find({
    collection: 'users',
    overrideAccess: true,
    where: {
      and: [{ status: { equals: 'active' } }, { emailAlerts: { equals: true } }],
    },
    limit: 50,
    depth: 0,
  })

  const recipientSet = new Set<string>(
    operators.docs.map((u) => u.email).filter((e) => Boolean(e) && !e.endsWith('.local')),
  )
  const fallbackAlertEmail = (process.env.ALERT_RECIPIENT_EMAIL || 'xicode2025@gmail.com').trim()
  if (fallbackAlertEmail) {
    recipientSet.add(fallbackAlertEmail)
  }
  const recipients = Array.from(recipientSet)
  if (recipients.length === 0) {
    return
  }

  const panelUrl = process.env.PUBLIC_URL || 'https://midas.xicode.site'
  const sevLabel = input.severity === 'critico' ? 'CRÍTICO' : 'ALERTA'
  const subject = `[MIDAS · ${sevLabel}] ${input.systemName} (${input.ip})`
  const html = buildBrutalistAlertHtml(input, panelUrl)

  const smtpHost = process.env.SMTP_HOST?.trim()
  const smtpPort = Number(process.env.SMTP_PORT || 465)
  const smtpUser = process.env.SMTP_USER?.trim()
  const smtpPass = process.env.SMTP_PASS?.trim()
  const smtpFrom =
    process.env.SMTP_FROM?.trim() || 'MIDAS SIEM No-Reply <no-reply@xicode.site>'

  const nowIso = new Date().toISOString()

  if (!smtpHost || !smtpUser || !smtpPass) {
    for (const recipient of recipients) {
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        data: {
          detection: input.detectionId,
          system: input.systemId,
          ip: input.ip,
          recipient,
          channel: 'email',
          status: 'skipped',
          subject,
          error: 'SMTP externo pendiente de configurar en .env (alerta registrada en bitácora).',
          sentAt: nowIso,
        },
      })
    }
    return
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  })

  for (const recipient of recipients) {
    try {
      await transporter.sendMail({
        from: smtpFrom,
        to: recipient,
        subject,
        html,
      })
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        data: {
          detection: input.detectionId,
          system: input.systemId,
          ip: input.ip,
          recipient,
          channel: 'email',
          status: 'sent',
          subject,
          sentAt: nowIso,
        },
      })
    } catch (err) {
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        data: {
          detection: input.detectionId,
          system: input.systemId,
          ip: input.ip,
          recipient,
          channel: 'email',
          status: 'error',
          subject,
          error: err instanceof Error ? err.message.slice(0, 500) : 'Error SMTP desconocido',
          sentAt: nowIso,
        },
      })
    }
  }

  // Integración opcional con Slack Webhook (Iteración 4)
  const slackWebhook = process.env.SLACK_WEBHOOK_URL?.trim()
  if (slackWebhook && slackWebhook.startsWith('https://hooks.slack.com/')) {
    try {
      const slackRes = await fetch(slackWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `*[MIDAS · ${sevLabel}]* ${input.systemName} (\`${input.systemHost}\`)\n• *IP:* \`${input.ip}\` | *Score:* \`${input.finalScore.toFixed(2)}\`\n• *Motivo:* ${input.explanation.split(' · Isolation Forest')[0]}\n• <${panelUrl}|Abrir Consola MIDAS>`,
        }),
        signal: AbortSignal.timeout(5_000),
      })
      await payload.create({
        collection: 'notifications',
        overrideAccess: true,
        data: {
          detection: input.detectionId,
          system: input.systemId,
          ip: input.ip,
          recipient: '#soc-alertas-midas',
          channel: 'slack',
          status: slackRes.ok ? 'sent' : 'error',
          subject,
          sentAt: nowIso,
        },
      })
    } catch {}
  }
}
