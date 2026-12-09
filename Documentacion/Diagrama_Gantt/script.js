(async function () {
  const res = await fetch('./data/plan.json');
  const plan = await res.json();

  const teamStrip = document.getElementById('team-strip');
  const filterSelect = document.getElementById('filter-member');
  const memberMap = Object.fromEntries(plan.equipo.map(m => [m.id, m]));
  let activeMember = 'all';

  function renderTeam() {
    teamStrip.innerHTML = '';
    plan.equipo.forEach(m => {
      const card = document.createElement('div');
      card.className = 'member' + (activeMember === m.id ? ' active' : '');
      card.innerHTML = `
        <img src="${m.avatar}" alt="${m.nombre}" />
        <div class="member-info">
          <strong>${m.nombre.split(' ').slice(0, 2).join(' ')}</strong>
          <span>${m.git ? '@' + m.git : m.rol.split('/')[0]}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        activeMember = activeMember === m.id ? 'all' : m.id;
        filterSelect.value = activeMember;
        renderTeam();
        renderTasks(activeMember);
      });
      teamStrip.appendChild(card);
    });
  }

  plan.equipo.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.nombre.toUpperCase();
    filterSelect.appendChild(opt);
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
      bar.style.background = mainResp ? mainResp.barBg : '#263EC5';
      bar.style.color = mainResp ? mainResp.barFg : '#FFFFFF';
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
    div.innerHTML = `<strong>${h.id} // SEMANA ${h.semana}</strong><span>${h.nombre}</span>`;
    milestonesEl.appendChild(div);
  });

  filterSelect.addEventListener('change', e => {
    activeMember = e.target.value;
    renderTeam();
    renderTasks(activeMember);
  });

  const tbtn = document.getElementById('theme-toggle');
  tbtn.addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'light' : 'dark');
    tbtn.textContent = dark ? 'MODO OSCURO' : 'MODO CLARO';
  });

  renderTeam();
  renderTasks('all');
})();
