
const socket = io();

let roomCode = null;
let gameState = null;
let company = null;
let section = "clients";
let selectedClient = null;
let selectedCase = null;
let selectedLocation = null;

const $ = id => document.getElementById(id);

const money = n =>
  `${Math.floor(n || 0).toLocaleString("es-ES")} €`;

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

function notify(message, type = "success") {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = `toast show ${type}`;

  clearTimeout(window.toastTimer);

  window.toastTimer = setTimeout(() => {
    toast.className = "toast";
  }, 3000);

  $("statusMessage").textContent = message;
}

function emit(event, data = {}) {
  if (!roomCode) return;

  socket.emit(event, data);
}

// CONEXIÓN

$("createShared").onclick = () => {
  socket.emit("createRoom", {
    mode: "shared",
    name: $("playerName").value
  });
};

$("createIndependent").onclick = () => {
  socket.emit("createRoom", {
    mode: "independent",
    name: $("playerName").value
  });
};

$("joinRoom").onclick = () => {
  socket.emit("joinRoom", {
    code: $("roomCode").value.toUpperCase(),
    name: $("playerName").value
  });
};

$("roomCode").addEventListener("input", e => {
  e.target.value = e.target.value.toUpperCase();
});

socket.on("joined", data => {
  roomCode = data.code;

  $("welcome").classList.add("hidden");
  $("game").classList.remove("hidden");

  $("companyCode").textContent = data.code;

  $("companyMode").textContent =
    data.mode === "shared"
      ? "COMPARTIDO"
      : "INDEPENDIENTE";

  notify("Bufete conectado correctamente.");
});

socket.on("state", state => {
  gameState = state;
  update();
});

socket.on("notice", data => {
  notify(data.message, data.type || "success");
});

socket.on("connect_error", () => {
  notify("Error de conexión con el servidor.", "error");
});

$("leave").onclick = () => location.reload();

$("advanceDay").onclick = () => {
  emit("advanceDay");
};

// EMPRESA ACTUAL

function getCompany() {
  if (!gameState) return null;

  if (gameState.mode === "shared") {
    return gameState.companies.shared;
  }

  return gameState.companies[socket.id] || null;
}

// NAVEGACIÓN

document.querySelectorAll(".folder-tab").forEach(button => {
  button.onclick = () => {
    section = button.dataset.section;
    selectedClient = null;
    selectedCase = null;
    selectedLocation = null;

    document.querySelectorAll(".folder-tab").forEach(tab => {
      tab.classList.toggle("selected", tab === button);
    });

    renderSection();
  };
});

// ACTUALIZAR TODO

function update() {
  company = getCompany();
  if (!company) return;

  $("money").textContent = money(company.money);
  $("reputation").textContent = company.reputation;
  $("employeeCount").textContent = company.staff.length;
  $("firmName").textContent = company.name;

  const hours = Math.floor(company.minutes / 60);
  const minutes = company.minutes % 60;

  $("clock").textContent =
    `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

  $("day").textContent = `DÍA ${company.day}`;

  $("playerList").textContent =
    gameState.players.map(p => p.name).join(" · ");

  if (selectedClient &&
      !company.clients.some(c => c.id === selectedClient)) {
    selectedClient = null;
  }

  if (selectedCase &&
      !company.cases.some(c => c.id === selectedCase)) {
    selectedCase = null;
  }

  renderSection();
}

// ENCABEZADOS

const sectionInfo = {
  clients: ["RECEPCIÓN", "Clientes"],
  city: ["DISTRITO CENTRAL", "Ciudad"],
  office: ["ADMINISTRACIÓN", "Mi bufete"],
  staff: ["RECURSOS HUMANOS", "Empleados"],
  cases: ["ARCHIVO JURÍDICO", "Expedientes"]
};

function renderSection() {
  if (!company) return;

  const info = sectionInfo[section];

  $("sectionEyebrow").textContent = info[0];
  $("sectionTitle").textContent = info[1];

  if (section === "clients") renderClients();
  if (section === "city") renderCity();
  if (section === "office") renderOffice();
  if (section === "staff") renderStaff();
  if (section === "cases") renderCases();
}

// CLIENTES

function renderClients() {
  const clients = company.clients.filter(c =>
    c.status === "waiting" || c.status === "accepted"
  );

  if (selectedClient) {
    const client = company.clients.find(c => c.id === selectedClient);

    if (client) {
      renderClientDetail(client);
      return;
    }
  }

  $("workspace").innerHTML = `
    <div class="document-card">
      <h3>Recepción de clientes</h3>
      <p>
        Aquí llegan las personas que necesitan representación legal.
        Selecciona un cliente para estudiar su situación.
      </p>
    </div>

    ${clients.length ? clients.map(c => `
      <div class="document-card">
        <h3>${esc(c.name)}</h3>
        <p><b>${esc(c.title)}</b></p>
        <p>${esc(c.description)}</p>

        <div class="document-meta">
          <span class="pill">${esc(c.type)}</span>
          <span class="pill yellow">${money(c.fee)}</span>
          <span class="pill">${c.age} años</span>
        </div>

        <button class="select-document"
          onclick="selectClient('${c.id}')">
          Abrir expediente del cliente →
        </button>
      </div>
    `).join("") : `
      <div class="empty-state">
        <span>📭</span>
        No hay clientes esperando.
      </div>
    `}
  `;

  setActions(`
    <p class="action-description">
      Selecciona un cliente para consultar sus datos,
      escuchar su historia y decidir si aceptas el caso.
    </p>
  `);
}

window.selectClient = id => {
  selectedClient = id;
  renderClients();
};

function renderClientDetail(c) {
  const accepted = c.status === "accepted";

  $("workspace").innerHTML = `
    <div class="document-card">
      <span class="pill">${esc(c.type)}</span>
      <h3>${esc(c.title)}</h3>

      <p>${esc(c.description)}</p>

      <div class="document-meta">
        <span class="pill">Cliente: ${esc(c.name)}</span>
        <span class="pill">${c.age} años</span>
        <span class="pill yellow">Honorarios: ${money(c.fee)}</span>
      </div>
    </div>

    <div class="document-card">
      <h3>Declaración inicial del cliente</h3>
      <p>“${esc(c.dialogue[0])}”</p>
      <p>“${esc(c.dialogue[1])}”</p>
    </div>

    <div class="document-card">
      <h3>Información del asunto</h3>
      <p>${esc(c.story)}</p>
      <p><b>Objetivo:</b> ${esc(c.objective)}</p>
      <p><b>Dificultad:</b> ${"★".repeat(c.difficulty)}</p>
    </div>

    <div class="document-card">
      <h3>Estado de la solicitud</h3>
      <span class="pill ${accepted ? "green" : "yellow"}">
        ${accepted ? "CLIENTE ACEPTADO" : "PENDIENTE DE DECISIÓN"}
      </span>
    </div>
  `;

  if (!accepted) {
    setActions(`
      <p class="action-description">
        Estudia el asunto antes de decidir.
        Aceptar al cliente creará un nuevo expediente.
      </p>

      <button class="action-button" onclick="acceptClient('${c.id}')">
        ✓ Aceptar cliente
      </button>

      <button class="action-button" onclick="rejectClient('${c.id}')">
        ✕ Rechazar cliente
      </button>

      <button class="action-button" onclick="backToClients()">
        ← Volver a recepción
      </button>
    `);
  } else {
    setActions(`
      <p class="action-description">
        Este cliente ya tiene un expediente abierto.
      </p>

      <button class="action-button" onclick="openClientCase('${c.id}')">
        📁 Abrir expediente
      </button>

      <button class="action-button" onclick="backToClients()">
        ← Volver a recepción
      </button>
    `);
  }
}

window.acceptClient = id => {
  emit("acceptClient", { clientId: id });
};

window.rejectClient = id => {
  emit("rejectClient", { clientId: id });
};

window.backToClients = () => {
  selectedClient = null;
  renderClients();
};

window.openClientCase = id => {
  const c = company.cases.find(x => x.clientId === id);

  if (!c) {
    notify("No se ha encontrado el expediente.", "error");
    return;
  }

  section = "cases";
  selectedCase = c.id;

  updateFolderSelection();
  renderCases();
};

// CIUDAD

const locations = [
  {
    id: "courthouse",
    name: "Juzgados",
    icon: "🏛️",
    description: "Lugar donde se celebran las vistas judiciales."
  },
  {
    id: "police",
    name: "Comisaría",
    icon: "🚓",
    description: "Consulta registros e informes policiales."
  },
  {
    id: "library",
    name: "Biblioteca jurídica",
    icon: "📚",
    description: "Archivos, leyes, contratos y documentación."
  },
  {
    id: "business",
    name: "Distrito empresarial",
    icon: "🏢",
    description: "Empresas, contactos y asuntos comerciales."
  },
  {
    id: "hospital",
    name: "Centro médico",
    icon: "🏥",
    description: "Informes y documentación médica."
  },
  {
    id: "cityhall",
    name: "Ayuntamiento",
    icon: "🏛",
    description: "Registros y documentación administrativa."
  }
];

function renderCity() {
  if (selectedLocation) {
    const place = locations.find(x => x.id === selectedLocation);

    $("workspace").innerHTML = `
      <div class="document-card">
        <h3>${place.icon} ${place.name}</h3>
        <p>${place.description}</p>
        <p class="small-muted">DISTRITO CENTRAL · CIUDAD DE JUSTICIA</p>
      </div>

      <div class="document-card">
        <h3>Investigación</h3>
        <p>
          Selecciona un expediente activo antes de realizar
          una investigación en esta ubicación.
        </p>
      </div>
    `;

    setActions(`
      <p class="action-description">
        Lugar seleccionado: ${place.name}.
      </p>

      <button class="action-button" onclick="chooseCaseForResearch()">
        🔎 Investigar un expediente
      </button>

      <button class="action-button" onclick="selectedLocation=null;renderCity()">
        ← Volver al mapa
      </button>
    `);

    $("currentLocation").textContent = place.name.toUpperCase();
    return;
  }

  $("workspace").innerHTML = `
    <div class="document-card">
      <h3>Mapa de la ciudad</h3>
      <p>
        Visita diferentes edificios para encontrar información
        útil para tus expedientes.
      </p>
    </div>

    <div class="city-grid">
      ${locations.map(p => `
        <button class="city-place" onclick="selectLocation('${p.id}')">
          <span>${p.icon}</span>
          <b>${p.name}</b>
          <small>${p.description}</small>
        </button>
      `).join("")}
    </div>
  `;

  $("currentLocation").textContent = "CIUDAD DE JUSTICIA";

  setActions(`
    <p class="action-description">
      Selecciona un edificio para visitar la zona.
    </p>
  `);
}

window.selectLocation = id => {
  selectedLocation = id;
  renderCity();
};

window.chooseCaseForResearch = () => {
  const active = company.cases.filter(c => c.status === "active");

  if (!active.length) {
    notify("No tienes expedientes activos.", "error");
    return;
  }

  setActions(`
    <p class="action-description">Selecciona el expediente que quieres investigar.</p>

    ${active.map(c => `
      <button class="action-button"
        onclick="researchCase('${c.id}')">
        ${esc(c.title)}
      </button>
    `).join("")}
  `);
};

window.researchCase = id => {
  emit("caseAction", {
    caseId: id,
    action: "investigate",
    location: selectedLocation
  });
};

// BUFETE

function renderOffice() {
  $("workspace").innerHTML = `
    <div class="document-card">
      <h3>Información de la empresa</h3>
      <p><b>Nombre:</b> ${esc(company.name)}</p>
      <p><b>Dinero:</b> ${money(company.money)}</p>
      <p><b>Nivel:</b> ${company.officeLevel}</p>
      <p><b>Capacidad:</b> ${company.capacity + 1} empleados</p>
    </div>

    <div class="document-card">
      <h3>Resultados judiciales</h3>
      <div class="document-meta">
        <span class="pill green">Ganados: ${company.stats.won}</span>
        <span class="pill red">Perdidos: ${company.stats.lost}</span>
      </div>
    </div>

    <div class="document-card">
      <h3>Gastos diarios</h3>
      <p>
        Nóminas: ${money(company.staff.reduce((n, s) => n + s.salary, 0))}
      </p>
      <p class="small-muted">
        Los salarios se descuentan al finalizar cada jornada.
      </p>
    </div>
  `;

  setActions(`
    <p class="action-description">
      Administra las instalaciones y los recursos de tu bufete.
    </p>

    <button class="action-button" onclick="upgradeOffice()">
      🏢 Mejorar instalaciones
    </button>

    <button class="action-button" onclick="showSection('staff')">
      👔 Gestionar empleados
    </button>
  `);
}

window.upgradeOffice = () => {
  emit("upgradeOffice");
};

// EMPLEADOS

const candidates = [
  ["Sofía Navarro", "Abogada", "Juicios", 3, 180],
  ["Marcos León", "Investigador", "Investigación", 3, 155],
  ["Eva Molina", "Asistente", "Organización", 2, 95],
  ["Adrián Vega", "Abogado", "Negociación", 2, 130],
  ["Paula Gil", "Abogada", "Mercantil", 4, 240],
  ["Carla Núñez", "Investigadora", "Investigación", 4, 220]
];

function renderStaff() {
  $("workspace").innerHTML = `
    <div class="document-card">
      <h3>Personal contratado</h3>

      ${company.staff.map(s => `
        <div class="staff-row">
          <div>
            <b>${esc(s.name)}</b>
            <div class="small-muted">
              ${esc(s.role)} · ${esc(s.specialty)}
            </div>
          </div>

          <div>
            <span class="pill">${"★".repeat(s.skill)}</span>
            <b>${money(s.salary)}/día</b>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="document-card">
      <h3>Candidatos disponibles</h3>

      ${candidates.map(c => {
        const hired = company.staff.some(s => s.name === c[0]);

        return `
          <div class="staff-row">
            <div>
              <b>${c[0]}</b>
              <div class="small-muted">${c[1]} · ${c[2]}</div>
            </div>

            <div>
              <span class="pill">${"★".repeat(c[3])}</span>
              <b>${money(c[4])}/día</b>
              <button class="select-document"
                onclick="hire('${c[0]}')"
                ${hired ? "disabled" : ""}>
                ${hired ? "Contratado" : "Contratar"}
              </button>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  setActions(`
    <p class="action-description">
      Contrata especialistas para que te ayuden a investigar
      y gestionar casos.
    </p>

    <button class="action-button" onclick="showSection('cases')">
      📁 Consultar expedientes
    </button>
  `);
}

window.hire = name => {
  emit("hireStaff", { staffId: name });
};

// EXPEDIENTES

function renderCases() {
  if (selectedCase) {
    const c = company.cases.find(x => x.id === selectedCase);

    if (c) {
      renderCaseDetail(c);
      return;
    }
  }

  const cases = company.cases;

  $("workspace").innerHTML = cases.length
    ? cases.map(c => `
      <div class="document-card">
        <h3>${esc(c.title)}</h3>
        <p>Cliente: ${esc(c.clientName)}</p>
        <p>${esc(c.description)}</p>

        <div class="document-meta">
          <span class="pill">${esc(c.type)}</span>
          <span class="pill">${"★".repeat(c.difficulty)}</span>
          <span class="pill yellow">${money(c.fee)}</span>
          <span class="pill ${c.status === "active" ? "green" : "red"}">
            ${esc(c.status.toUpperCase())}
          </span>
        </div>

        <button class="select-document"
          onclick="selectCase('${c.id}')">
          Abrir expediente →
        </button>
      </div>
    `).join("")
    : `
      <div class="empty-state">
        <span>📁</span>
        Todavía no tienes expedientes.
        Acepta un cliente para crear el primero.
      </div>
    `;

  setActions(`
    <p class="action-description">
      Aquí se guardan todos los casos aceptados por tu bufete.
    </p>

    <button class="action-button" onclick="showSection('clients')">
      ♟ Ir a clientes
    </button>
  `);
}

window.selectCase = id => {
  selectedCase = id;
  renderCases();
};

function renderCaseDetail(c) {
  const found = c.evidence.filter(e => e.found).length;

  $("workspace").innerHTML = `
    <div class="document-card">
      <span class="pill">${esc(c.type)}</span>
      <h3>${esc(c.title)}</h3>
      <p><b>Cliente:</b> ${esc(c.clientName)}</p>
      <p>${esc(c.description)}</p>
      <p><b>Historia:</b> ${esc(c.story)}</p>
      <p><b>Objetivo jurídico:</b> ${esc(c.objective)}</p>
    </div>

    <div class="document-card">
      <h3>Datos del expediente</h3>
      <p>Dificultad: ${"★".repeat(c.difficulty)}</p>
      <p>Fecha límite: día ${c.deadline}</p>
      <p>Pruebas reunidas: ${found}/${c.evidence.length}</p>
      <p>Entrevista: ${c.interviewed ? "Completada" : "Pendiente"}</p>
      <p>Investigación: ${c.investigated ? "Completada" : "Pendiente"}</p>
      <p>Interrogatorio: ${c.interrogated ? "Completado" : "Pendiente"}</p>
      <p>Preparación: ${c.prepared ? "Lista" : "Pendiente"}</p>
    </div>

    <div class="document-card">
      <h3>Pruebas y documentos</h3>

      ${c.evidence.map(e => `
        <div class="evidence-row ${e.found ? "found" : ""}">
          <div>
            <b>${esc(e.name)}</b>
            <div class="small-muted">${esc(e.description)}</div>
          </div>

          <span>${e.found ? "✓" : "?"}</span>
        </div>
      `).join("")}
    </div>

    <div class="document-card">
      <h3>Testigo principal</h3>
      <p><b>${esc(c.witness.name)}</b> · ${esc(c.witness.role)}</p>
      <p>Declaración: “${esc(c.witness.statement)}”</p>
    </div>
  `;

  if (c.status === "active") {
    setActions(`
      <p class="action-description">
        Acciones disponibles para este expediente.
        Cada acción consume tiempo del día.
      </p>

      <button class="action-button"
        onclick="caseAction('${c.id}','interview')"
        ${c.interviewed ? "disabled" : ""}>
        🗣 Entrevistar al cliente
      </button>

      <button class="action-button"
        onclick="caseAction('${c.id}','investigate')"
        ${c.investigated ? "disabled" : ""}>
        🔎 Investigar
      </button>

      <button class="action-button"
        onclick="caseAction('${c.id}','interrogate')"
        ${c.interrogated ? "disabled" : ""}>
        👤 Interrogar testigo
      </button>

      <button class="action-button"
        onclick="caseAction('${c.id}','consult')">
        📄 Consultar pruebas
      </button>

      <button class="action-button"
        onclick="caseAction('${c.id}','prepare')"
        ${c.prepared ? "disabled" : ""}>
        ⚖ Preparar juicio
      </button>

      <button class="action-button"
        onclick="startCourt('${c.id}')"
        ${c.prepared && !c.trialStarted ? "" : "disabled"}>
        🏛 Celebrar juicio
      </button>

      <button class="action-button"
        onclick="assignLawyer('${c.id}')">
        👔 Asignar empleado
      </button>

      <button class="action-button" onclick="selectedCase=null;renderCases()">
        ← Volver a expedientes
      </button>
    `);
  } else {
    setActions(`
      <p class="action-description">
        ${esc(c.result || "Este expediente está cerrado.")}
      </p>

      <button class="action-button" onclick="selectedCase=null;renderCases()">
        ← Volver a expedientes
      </button>
    `);
  }
}

// ACCIONES DE CASO

window.caseAction = (caseId, action) => {
  emit("caseAction", { caseId, action });
};

window.assignLawyer = caseId => {
  const options = company.staff.map(s => `
    <button class="action-button"
      onclick="assignTo('${caseId}','${s.id}')">
      ${esc(s.name)} · ${esc(s.role)}
    </button>
  `).join("");

  setActions(`
    <p class="action-description">Selecciona el empleado que quieres asignar.</p>
    ${options}
    <button class="action-button" onclick="renderCases()">Cancelar</button>
  `);
};

window.assignTo = (caseId, staffMemberId) => {
  emit("assignStaff", { caseId, staffMemberId });
};

window.startCourt = caseId => {
  const c = company.cases.find(x => x.id === caseId);

  if (!c || !c.prepared) {
    notify("Primero debes preparar el juicio.", "error");
    return;
  }

  if (typeof window.startLawCourt !== "function") {
    notify("No se ha podido cargar courtroom.js.", "error");
    return;
  }

  emit("startTrial", { caseId });

  window.startLawCourt(c, {
    resolve: result => {
      emit("resolveTrial", {
        caseId,
        argument: result
      });
    }
  });
};

// ACCIONES DEL PANEL

function setActions(html) {
  $("actionPanel").innerHTML = html;
}

window.showSection = name => {
  section = name;
  selectedClient = null;
  selectedCase = null;
  selectedLocation = null;

  updateFolderSelection();
  renderSection();
};

function updateFolderSelection() {
  document.querySelectorAll(".folder-tab").forEach(tab => {
    tab.classList.toggle("selected", tab.dataset.section === section);
  });
}

// INICIO

$("closeModal").onclick = () => {
  $("modal").classList.add("hidden");
};

socket.on("disconnect", () => {
  notify("Se ha perdido la conexión con el servidor.", "error");
});
