const details = {
  kp: "Alianzas estratégicas con UTXJ (laboratorio vivo), Supabase (PostgreSQL administrado), Cloudflare (proxy/TLS) y programas académicos sin costo de licencias propietarias.",
  ka: "Ingesta continua desde Nginx/Vector, evaluación híbrida (reglas R01–R08 + Isolation Forest), reentrenamiento semanal automático y contención segura vía nftables.",
  kr: "Motor de reglas en TypeScript, modelo Isolation Forest (AUC 0.9642, 15 features), servicio systemd midas-blocker y equipo multidisciplinario Xicode (6 integrantes).",
  vp: "SIEM/IDS ligero (≤ 5 GB RAM), 100 % auditable y en español, que detecta anomalías con IA explicable y ejecuta bloqueos con aprobación humana sin licencias comerciales.",
  cr: "Panel operativo con semáforo de 3 estados para personal de TI no experto, alertas SMTP/Slack deduplicadas y control de acceso por roles (ADMIN, ANALISTA_SOC, AUDITOR).",
  ch: "Panel web HTTPS (midas.xicode.site), repositorio open-source en GitHub, notificaciones por correo SMTP / Slack Webhook y documentación técnica.",
  cs: "PyMEs mexicanas, instituciones educativas (UTXJ) y administradores de servidores VPS que no pueden costear SIEMs comerciales (Splunk, ELK Enterprise).",
  cost: "Inversión de desarrollo nivelado de $210,000 MXN (750 h), operación post-subsidio acotada ($60,324 MXN/año) y presupuesto VPS ≤ 5 GB RAM.",
  rev: "Ahorro de $689,328.59 MXN en TCO a 3 años frente a SIEM comercial, VAN de $245,553.10 MXN, ROI 211.18 %, Payback 16.0 meses y SROI ajustado de 1.65:1."
};

document.querySelectorAll('.block').forEach(el => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.block').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    const key = el.dataset.key;
    document.getElementById('detail-text').textContent = details[key] || '';
  });
});
