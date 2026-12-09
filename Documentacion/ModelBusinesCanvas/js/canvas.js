const details = {
  kp: "ALIANZAS CLAVE: UTXJ (entidad académica y laboratorio vivo), Supabase (PostgreSQL administrado), Cloudflare (proxy/IP real) y ecosistema 100 % open-source.",
  ka: "ACTIVIDADES CLAVE: Ingesta continua Nginx/auth.log con Vector, motor híbrido R01–R08 + Isolation Forest, reentrenamiento semanal y contención atómica nftables.",
  kr: "RECURSOS CLAVE: Pipeline ML reproducible (AUC 0.9642, 15 features), servicio systemd midas-blocker (50 MB RAM) y célula multidisciplinaria Xicode (6 especialistas).",
  vp: "PROPUESTA DE VALOR: SIEM/IDS ligero (≤ 5 GB RAM), transparente y sin licencias comerciales. Combina IA explicable en español con bloqueo seguro aprobado por humanos.",
  cr: "RELACIÓN CON CLIENTES: Panel operativo con semáforo de 3 estados para personal de TI no experto, alertas SMTP/Slack deduplicadas y segregación RBAC estricta.",
  ch: "CANALES: Consola web HTTPS (midas.xicode.site), repositorio abierto con Docker Compose, notificaciones SMTP (Nodemailer) y Slack Webhook.",
  cs: "SEGMENTOS DE CLIENTES: PyMEs mexicanas, instituciones educativas (UTXJ) y equipos con servidores VPS que no pueden costear SIEM comerciales.",
  cost: "ESTRUCTURA DE COSTOS: Capex nivelado $210,000 MXN (ahorro 73.96 % vs lineal), Opex anual acotado $60,324 MXN y operación en VPS ≤ 5 GB RAM.",
  rev: "RETORNO Y VALOR: Ahorro de $689,328.59 MXN en TCO a 3 años frente a SIEM comercial, VAN $245,553.10 MXN, ROI 211.18 %, Payback 16.0 meses y SROI 1.65 : 1."
};

document.querySelectorAll('.block').forEach(el => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.block').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    document.getElementById('detail-text').textContent = details[el.dataset.key] || '';
  });
});

const tbtn = document.getElementById('theme-toggle');
tbtn.addEventListener('click', () => {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
  tbtn.textContent = dark ? 'MODO OSCURO' : 'MODO CLARO';
});
