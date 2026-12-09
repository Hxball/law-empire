
const socket = io();

let roomCode = null;
let gameState = null;
let currentCompany = null;
let currentMode = null;
let currentView = 'city';

const $ = id => document.getElementById(id);

const money = n =>
  `${Math.floor(n).toLocaleString('es-ES')} €`;

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

function toast(message, type = 'success') {
  const el = $('toast');
  el.textContent = message;
  el.className = `toast show ${type}`;

  clearTimeout(window.toastTimer);

  window.toastTimer = setTimeout(() => {
    el.className = 'toast';
  }, 3300);
}

function emit(event, data = {}) {
  if (!roomCode) {
    toast('Primero debes entrar en una empresa.', 'error');
    return;
  }

  socket.emit(event, data);
}

// CONEXIÓN Y SALAS

$('createShared').onclick = () => {
  socket.emit('createRoom', {
    mode: 'shared',
    name: $('playerName').value
  });
};

$('createIndependent').onclick = () => {
  socket.emit('createRoom', {
    mode: 'independent',
    name: $('playerName').value
  });
};

$('joinRoom').onclick = () => {
  socket.emit('joinRoom', {
    code: $('roomCode').value,
    name: $('playerName').value
  });
};

$('roomCode').addEventListener('input', e => {
  e.target.value = e.target.value.toUpperCase();
});

socket.on('joined', data => {
  roomCode = data.code;
  currentMode = data.mode;

  $('welcome').classList.add('hidden');
  $('game').classList.remove('hidden');

  $('companyCode').textContent = data.code;

  $('companyMode').textContent =
    data.mode === 'shared'
      ? 'Empresa compartida'
      : 'Empresas independientes';

  toast('Te has conectado a LAW EMPIRE.');
});

socket.on('state', state => {
  gameState = state;
  render();
});

socket.on('notice', n => {
  toast(n.message, n.type);
});

socket.on('connect_error', () => {
  toast('No se pudo conectar con el servidor. Recarga la página.', 'error');
});

$('leave').onclick = () => location.reload();
$('advanceDay').onclick = () => emit('advanceDay');

// NAVEGACIÓN

document.querySelectorAll('.nav').forEach(btn => {
  btn.onclick = () => showView(btn.dataset.view);
});

function showView(view) {
  currentView = view;

  document.querySelectorAll('.nav').forEach(b => {
    b.classList.toggle('active', b.dataset.view === view);
  });

  document.querySelectorAll('.view').forEach(v => {
    v.classList.toggle('active', v.id === `view-${view}`);
  });

  render();
}

// EMPRESA

function getMyCompany() {
  if (!gameState) return null;

  if (gameState.mode === 'shared') {
    return gameState.companies.shared;
  }

  return gameState.companies[socket.id]
    || Object.values(gameState.companies)[0]
    || null;
}

// ACTUALIZAR INTERFAZ

function render() {
  if (!gameState) return;

  currentCompany = getMyCompany();

  if (!currentCompany) return;

  $('money').textContent = money(currentCompany.money);
  $('reputation').textContent = currentCompany.reputation;
  $('day').textContent = currentCompany.day;
  $('employeeCount').textContent = currentCompany.staff.length;

  $('players').innerHTML = gameState.players.map(p => `
    <div class="player-chip">
      <span class="avatar">${esc(p.name.slice(0, 1).toUpperCase())}</span>
      ${esc(p.name)}
      ${p.id === gameState.host ? '<small>HOST</small>' : ''}
    </div>
  `).join('');

  $('caseBadge').textContent =
    currentCompany.cases.filter(c => c.status === 'active').length;

  renderCity();
  renderOffice();
  renderCases();
  renderStaff();
  renderLog();
}

// CIUDAD

function renderCity() {
  const waiting = currentCompany.clients.filter(c => c.status === 'waiting');

  $('clientPreview').innerHTML = waiting.length
    ? waiting.slice(0, 2).map(c => `
      <div class="mini-client">
        <div class="avatar big">${esc(c.name[0])}</div>

        <div>
          <b>${esc(c.name)}</b>
          <p>${esc(c.title)}</p>
          <small>Honorarios: ${money(c.fee)}</small>
        </div>

        <button class="primary tiny-btn"
          onclick="openClient('${c.id}')">
          Atender
        </button>
      </div>
    `).join('')
    : '<p class="muted">No hay clientes esperando. Los nuevos llegarán automáticamente.</p>';

  $('quickStats').innerHTML = `
    <div>
      <small>Casos ganados</small>
      <b>${currentCompany.stats.won}</b>
    </div>

    <div>
      <small>Casos perdidos</small>
      <b>${currentCompany.stats.lost}</b>
    </div>

    <div>
      <small>Nivel del bufete</small>
      <b>${currentCompany.officeLevel}</b>
    </div>

    <div>
      <small>Casos activos</small>
      <b>${currentCompany.cases.filter(c => c.status === 'active').length}</b>
    </div>
  `;
}

// BUFETE

function renderOffice() {
  const cost = currentCompany.officeLevel * 1800;

  $('officeContent').innerHTML = `
    <div class="panel office-card">
      <div class="big-icon">🏢</div>

      <h3>Instalaciones · Nivel ${currentCompany.officeLevel}</h3>

      <p class="muted">
        Capacidad para ${currentCompany.capacity + 1} empleados y más expedientes.
      </p>

      <div class="progress">
        <span style="width:${Math.min(100, currentCompany.staff.length / (currentCompany.capacity + 1) * 100)}%"></span>
      </div>

      <button class="primary" onclick="emit('upgradeOffice')">
        Ampliar instalaciones · ${money(cost)}
      </button>
    </div>

    <div class="panel office-card">
      <div class="big-icon">💰</div>
      <h3>Finanzas</h3>

      <p>Saldo actual <strong>${money(currentCompany.money)}</strong></p>

      <p class="muted">
        Los honorarios se ingresan al aceptar clientes.
        Las nóminas se cobran al avanzar los días.
      </p>

      <div class="finance-row">
        <span>Salarios diarios</span>
        <b>${money(currentCompany.staff.reduce((n, s) => n + (s.salary || 0), 0))}</b>
      </div>
    </div>

    <div class="panel office-card">
      <div class="big-icon">⭐</div>
      <h3>Prestigio</h3>

      <p class="muted">
        La reputación aumenta al ganar juicios y aceptar clientes.
        Los casos difíciles pueden impulsar tu fama.
      </p>

      <strong class="prestige">${currentCompany.reputation} puntos</strong>
    </div>
  `;
}

// EXPEDIENTES

function renderCases() {
  const cases = currentCompany.cases;

  $('casesContent').innerHTML = cases.length
    ? cases.map(c => caseCard(c)).join('')
    : `
      <div class="empty panel">
        <span>📁</span>
        <h3>Aún no tienes expedientes</h3>
        <p>Visita la recepción de tu bufete y atiende a los clientes que vayan llegando.</p>
        <button class="secondary" onclick="showView('city')">
          Ir a la ciudad
        </button>
      </div>
    `;
}

function caseCard(c) {
  const found = c.evidence.filter(e => e.found).length;

  return `
    <article class="panel case-card">
      <div class="case-top">
        <div>
          <span class="tag">${esc(c.type)}</span>
          <span class="tag difficulty">
            Dificultad ${'★'.repeat(c.difficulty)}
          </span>
        </div>

        <span class="status ${c.status}">
          ${c.status === 'active' ? 'ACTIVO'
            : c.status === 'won' ? 'GANADO'
            : c.status === 'lost' ? 'PERDIDO'
            : 'VENCIDO'}
        </span>
      </div>

      <h3>${esc(c.title)}</h3>

      <p class="muted">
        Cliente: ${esc(c.clientName)} · Plazo: día ${c.deadline}
      </p>

      <div class="case-stats">
        <span>Pruebas: <b>${found}/${c.evidence.length}</b></span>
        <span>Honorarios: <b>${money(c.fee)}</b></span>
      </div>

      ${c.status === 'active' ? `
        <div class="case-actions">

          <label>
            Abogado asignado

            <select onchange="emit('assignStaff',{
              caseId:'${c.id}',
              staffMemberId:this.value
            })">

              <option value="">Sin asignar</option>

              ${currentCompany.staff.map(s => `
                <option value="${s.id}" ${c.assigned === s.id ? 'selected' : ''}>
                  ${esc(s.name)} · ${esc(s.specialty)}
                </option>
              `).join('')}

            </select>
          </label>

          <div class="evidence-list">
            ${c.evidence.map(e => `
              <span class="evidence ${e.found ? 'found' : ''}">
                ${e.found ? '✓' : '○'} ${esc(e.name)}
              </span>
            `).join('')}
          </div>

          <div class="button-row">
            <button class="secondary"
              onclick="investigate('${c.id}','biblioteca')">
              📚 Investigar biblioteca
            </button>

            <button class="secondary"
              onclick="investigate('${c.id}','comisaria')">
              🚓 Comisaría
            </button>

            <button class="secondary"
              onclick="investigate('${c.id}','distrito')">
              🏙 Distrito
            </button>

            <button class="primary"
              onclick="openTrial('${c.id}')">
              ⚖ Preparar juicio
            </button>
          </div>
        </div>
      ` : `
        <p class="result-line">
          Resultado: ${esc(c.trialResult || 'Plazo agotado')}
        </p>
      `}
    </article>
  `;
}

// EMPLEADOS

function renderStaff() {
  const candidates = [
    ['Sofía Navarro', 'Abogada', 3, 180, 'Juicios'],
    ['Marcos León', 'Investigador', 3, 155, 'Investigación'],
    ['Eva Molina', 'Asistente', 2, 95, 'Organización'],
    ['Adrián Vega', 'Abogado', 2, 130, 'Negociación'],
    ['Paula Gil', 'Abogada', 4, 240, 'Mercantil'],
    ['Carla Núñez', 'Investigadora', 4, 220, 'Investigación']
  ];

  $('staffContent').innerHTML = `
    <div class="panel">
      <div class="panel-title">
        <h3>Tu equipo</h3>
        <span class="tag">${currentCompany.staff.length}/${currentCompany.capacity + 1}</span>
      </div>

      ${currentCompany.staff.map(s => `
        <div class="staff-row">
          <div class="avatar">${esc(s.name[0])}</div>

          <div class="staff-info">
            <b>${esc(s.name)}</b>
            <small>${esc(s.role)} · ${esc(s.specialty)}</small>
          </div>

          <div class="skill">${'★'.repeat(s.skill || 1)}</div>

          <b>
            ${money(s.salary || 0)}
            <small>/día</small>
          </b>
        </div>
      `).join('')}
    </div>

    <div class="panel">
      <div class="panel-title">
        <h3>Candidatos</h3>
      </div>

      <p class="muted">
        La contratación cuesta dos días de salario por adelantado.
      </p>

      ${candidates.map(c => `
        <div class="candidate-row">
          <div>
            <b>${c[0]}</b>
            <small>${c[1]} · ${c[4]} · ${'★'.repeat(c[2])}</small>
          </div>

          <div>
            <b>${money(c[3])}/día</b>

            <button class="secondary hire-btn"
              onclick="emit('hireStaff',{staffId:'${c[0]}'})">
              Contratar
            </button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// ACTIVIDAD

function renderLog() {
  $('logContent').innerHTML = currentCompany.log.map(l => `
    <div class="log-row">
      <span class="log-day">DÍA ${l.day}</span>
      <span>${esc(l.message)}</span>
      <small>${esc(l.time || '')}</small>
    </div>
  `).join('');
}

// CLIENTES

window.openClient = id => {
  const c = currentCompany.clients.find(x => x.id === id);
  if (!c) return;

  modal(`
    <p class="eyebrow">NUEVO CLIENTE · ${esc(c.type)}</p>

    <h2>${esc(c.name)}</h2>

    <p class="muted">
      ${c.age} años · Solicitud de asesoramiento
    </p>

    <div class="dialogue">
      “${esc(c.dialogue[0])} ${esc(c.dialogue[1])}”
    </div>

    <h3>${esc(c.title)}</h3>

    <p>${esc(c.desc)}</p>

    <div class="offer">
      <span>Honorarios propuestos</span>
      <strong>${money(c.fee)}</strong>
    </div>

    <p class="muted">
      Dificultad: ${'★'.repeat(c.difficulty)} · Plazo inicial: 2 días
    </p>

    <div class="button-row">
      <button class="primary"
        onclick="emit('acceptClient',{clientId:'${c.id}'});closeModal()">
        Aceptar cliente
      </button>

      <button class="secondary"
        onclick="emit('rejectClient',{clientId:'${c.id}'});closeModal()">
        Rechazar
      </button>
    </div>
  `);
};

// INVESTIGACIÓN

window.investigate = (caseId, location) => {
  emit('investigate', { caseId, location });
};

// --------------------------------------------------
// NUEVO SISTEMA CINEMATOGRÁFICO DE JUICIOS
// --------------------------------------------------

window.openTrial = id => {
  const c = currentCompany.cases.find(x => x.id === id);

  if (!c) return;

  if (c.status !== 'active') {
    toast('Este expediente ya no está activo.', 'error');
    return;
  }

  if (c.trialStarted) {
    toast('Este juicio ya ha comenzado.', 'error');
    return;
  }

  const found = c.evidence.filter(e => e.found).length;

  modal(`
    <p class="eyebrow">JUZGADOS · PREPARACIÓN DE VISTA</p>

    <h2>${esc(c.title)}</h2>

    <p>
      Estás a punto de entrar en la sala de justicia.
      Revisa tu expediente antes de comenzar.
    </p>

    <div class="panel" style="padding:15px;margin:15px 0">
      <p><b>Cliente:</b> ${esc(c.clientName)}</p>
      <p><b>Tipo:</b> ${esc(c.type)}</p>
      <p><b>Dificultad:</b> ${'★'.repeat(c.difficulty)}</p>
      <p><b>Pruebas reunidas:</b> ${found} de ${c.evidence.length}</p>
    </div>

    <div class="button-row">
      <button class="primary" id="enterCourtButton">
        ⚖ ENTRAR EN JUICIO
      </button>

      <button class="secondary" onclick="closeModal()">
        Seguir investigando
      </button>
    </div>
  `);

  const enterButton = $('enterCourtButton');

  enterButton.onclick = () => {
    if (typeof window.startLawCourt !== 'function') {
      toast('No se ha podido cargar courtroom.js. Comprueba el archivo.', 'error');
      return;
    }

    closeModal();

    // Avisamos al servidor de que comienza el juicio.
    emit('startTrial', { caseId: id });

    // Abrimos la pantalla de carga y la escena de juicio.
    window.startLawCourt(c, {
      resolve: argument => {
        emit('resolveTrial', {
          caseId: id,
          argument
        });
      }
    });
  };
};

// MODALES

function modal(html) {
  $('modalContent').innerHTML = html;
  $('modal').classList.remove('hidden');
}

window.closeModal = () => {
  $('modal').classList.add('hidden');
};

$('closeModal').onclick = closeModal;

$('modal').addEventListener('click', e => {
  if (e.target === $('modal')) {
    closeModal();
  }
});

// EDIFICIOS DE LA CIUDAD

document.querySelectorAll('.building').forEach(b => {
  b.onclick = () => visit(b.dataset.location);
});

function visit(location) {
  if (location === 'bufete') {
    showView('city');

    const waiting = currentCompany.clients.filter(
      c => c.status === 'waiting'
    );

    if (waiting.length) {
      openClient(waiting[0].id);
    } else {
      toast('La recepción está tranquila. Los clientes llegan automáticamente.');
    }

    return;
  }

  const info = {
    juzgados: [
      'Juzgados',
      'Aquí se celebran las vistas. Abre un expediente y prepara el juicio cuando tengas pruebas.'
    ],

    comisaria: [
      'Comisaría',
      'Puedes buscar informes y declaraciones relacionados con tus expedientes.'
    ],

    banco: [
      'Banco',
      'Consulta las finanzas de tu empresa y controla tus gastos.'
    ],

    biblioteca: [
      'Biblioteca',
      'Investiga archivos, contratos y documentos de los casos activos.'
    ],

    distrito: [
      'Distrito empresarial',
      'Aquí encontrarás contactos y asuntos comerciales.'
    ]
  }[location];

  if (!info) return;

  modal(`
    <p class="eyebrow">CIUDAD DE JUSTICIA</p>

    <h2>${info[0]}</h2>

    <p>${info[1]}</p>

    <button class="primary"
      onclick="closeModal();showView('${location === 'juzgados' ? 'cases' : location === 'banco' ? 'office' : 'cases'}')">
      Abrir sección relacionada
    </button>
  `);
}
