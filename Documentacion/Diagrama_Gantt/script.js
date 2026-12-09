(async function () {
  const res = await fetch('./data/plan.json');
  const plan = await res.json();

  const teamStrip = document.getElementById('team-strip');
  const filterSelect = document.getElementById('filter-member');
  const memberMap = Object.fromEntries(plan.equipo.map(m => [m.id, m]));

  plan.equipo.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.nombre;
    filterSelect.appendChild(opt);

    const card = document.createElement('div');
    card.className = 'member';
    card.innerHTML = `
      <div class="avatar" style="background:${m.color}">${m.iniciales}</div>
      <div class="member-info">
        <strong>${m.nombre.split(' ').slice(0, 2).join(' ')}</strong>
        <span>${m.rol}</span>
      </div>
    `;
    teamStrip.appendChild(card);
  });

  const rowsEl = document.getElementById('gantt-rows');

  function renderTasks(filterId) {
    rowsEl.innerHTML = '';
    const tasks = filterId === 'all'
      ? plan.tareas
      : plan.tareas.filter(t => t.responsables.includes(filterId));

    tasks.forEach(t => {
      const row = document.createElement('div');
      row.className = 'gantt-row';

      const mainResp = memberMap[t.responsables[0]];
      const respLabels = t.responsables.map(id => memberMap[id]?.iniciales || id).join(' · ');

      const meta = document.createElement('div');
      meta.className = 'task-meta';
      meta.innerHTML = `
        <div class="etapa">${t.etapa}</div>
        <div class="nombre">${t.nombre}</div>
        <div class="entregable">${t.entregable}</div>
      `;

      const track = document.createElement('div');
      track.className = 'cell-track';

      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.gridColumn = `${t.inicioSem} / ${t.finSem + 1}`;
      bar.style.background = mainResp ? mainResp.color : '#38bdf8';
      bar.innerHTML = `<span>S${t.inicioSem}–S${t.finSem}</span><span>${respLabels}</span>`;

      track.appendChild(bar);
      row.appendChild(meta);
      row.appendChild(track);
      rowsEl.appendChild(row);
    });
  }

  const milestonesEl = document.getElementById('milestones');
  plan.hitos.forEach(h => {
    const div = document.createElement('div');
    div.className = 'hito';
    div.innerHTML = `<strong>${h.id} · Semana ${h.semana}</strong><span>${h.nombre}</span>`;
    milestonesEl.appendChild(div);
  });

  filterSelect.addEventListener('change', e => renderTasks(e.target.value));
  renderTasks('all');
})();
