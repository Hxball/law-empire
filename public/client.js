const socket = io();

let gameState = null;
let selectedClient = null;

const $ = id => document.getElementById(id);

function createRoom(mode) {
  const name = $("playerName").value.trim() || "Abogado";
  socket.emit("createRoom", { mode, name });
}

function joinRoom() {
  const name = $("playerName").value.trim() || "Abogado";
  const code = $("roomCode").value.trim();

  if (!code) {
    showToast("Escribe un código de empresa.");
    return;
  }

  socket.emit("joinRoom", { code, name });
}

socket.on("roomCreated", data => {
  $("roomCodeLabel").textContent = data.code;
});

socket.on("gameState", state => {
  gameState = state;
  $("menu").classList.add("hidden");
  $("game").classList.remove("hidden");
  renderGame();
});

socket.on("gameError", message => {
  showToast(message);
  $("menuError").textContent = message;
});

function renderGame() {
  if (!gameState) return;

  const company = gameState.company;

  $("money").textContent = company.money.toLocaleString("es-ES");
  $("reputation").textContent = company.reputation;
  $("day").textContent = gameState.day;
  $("employeeCount").textContent = company.employees.length;
  $("roomCodeLabel").textContent = gameState.code;
  $("roomMode").textContent =
    gameState.mode === "shared" ? "Bufete compartido" : "Bufetes independientes";

  $("playersList").innerHTML = gameState.players.map(player => `
    <div class="player-entry">
      <span class="online-dot"></span>
      ${escapeHTML(player.name)}
      ${player.id === gameState.playerId ? "<small>(Tú)</small>" : ""}
    </div>
  `).join("");

  renderClients();
  renderCases();
  renderStaff();
  renderOffice();
  renderLog();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(element => {
    element.classList.add("hidden");
  });

  const selected = $("page-" + page);
  if (selected) selected.classList.remove("hidden");
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.classList.add("hidden");
  }, 3000);
}

function renderClients() {
  const clients = gameState.company.clients;

  if (!clients.length) {
    $("clientsList").innerHTML = `
      <div class="empty-state">
        <span>📭</span>
        <h3>No hay clientes esperando</h3>
        <p>Los nuevos clientes irán llegando automáticamente.</p>
      </div>
    `;
    return;
  }

  $("clientsList").innerHTML = clients.map(client => `
    <article class="game-card">
      <div class="card-top">
        <span class="tag">${escapeHTML(client.type)}</span>
        <span class="price">${client.fee.toLocaleString("es-ES")} €</span>
      </div>
      <h3>${escapeHTML(client.name)}</h3>
      <p>${escapeHTML(client.story)}</p>
      <div class="card-meta">
        Dificultad: ${"★".repeat(client.difficulty)}
        · Plazo: ${client.deadline} días
      </div>
      <button onclick="openClient('${client.id}')">Entrevistar cliente</button>
    </article>
  `).join("");
}

function openClient(clientId) {
  const client = gameState.company.clients.find(c => c.id === clientId);
  if (!client) return;

  selectedClient = client;

  $("dialogName").textContent = client.name;
  $("dialogStory").textContent = `"${client.story}"`;
  $("dialogDetails").innerHTML = `
    <p><strong>Especialidad:</strong> ${escapeHTML(client.type)}</p>
    <p><strong>Honorarios:</strong> ${client.fee.toLocaleString("es-ES")} €</p>
    <p><strong>Dificultad:</strong> ${client.difficulty}/3</p>
    <p><strong>Plazo estimado:</strong> ${client.deadline} días</p>
  `;

  $("acceptButton").onclick = () => {
    socket.emit("acceptClient", { clientId: client.id });
    closeDialog();
    showPage("cases");
  };

  $("rejectButton").onclick = () => {
    socket.emit("rejectClient", { clientId: client.id });
    closeDialog();
  };

  $("dialog").classList.remove("hidden");
}

function closeDialog() {
  $("dialog").classList.add("hidden");
}

function renderCases() {
  const cases = gameState.company.cases;

  if (!cases.length) {
    $("casesList").innerHTML = `
      <div class="empty-state">
        <span>📁</span>
        <h3>Tu archivo está vacío</h3>
        <p>Acepta un cliente para abrir tu primer expediente.</p>
      </div>
    `;
    return;
  }

  $("casesList").innerHTML = cases.map(currentCase => {
    const evidence = currentCase.evidence || [];
    const found = evidence.filter(e => e.found).length;
    const employee = gameState.company.employees.find(
      e => e.id === currentCase.assignedEmployee
    );

    let actions = "";

    if (currentCase.status === "Investigación") {
      actions = evidence.map(item => `
        <button class="secondary action-button"
          ${item.found ? "disabled" : ""}
          onclick="investigate('${currentCase.id}', '${item.id}')">
          ${item.found ? "✓ " : "🔎 "}
          ${escapeHTML(item.name)}
        </button>
      `).join("");
    } else if (currentCase.status === "Listo para juicio") {
      actions = `
        <div class="assign-row">
          <select id="assign-${currentCase.id}">
            <option value="">Asignar abogado</option>
            ${gameState.company.employees.map(e => `
              <option value="${e.id}" ${e.id === currentCase.assignedEmployee ? "selected" : ""}>
                ${escapeHTML(e.name)}
              </option>
            `).join("")}
          </select>
          <button class="secondary" onclick="assignEmployee('${currentCase.id}')">Asignar</button>
        </div>
        <button onclick="holdTrial('${currentCase.id}')">Celebrar juicio</button>
      `;
    } else {
      actions = `<div class="result-label">${escapeHTML(currentCase.result || "Finalizado")}</div>`;
    }

    return `
      <article class="game-card">
        <div class="card-top">
          <span class="tag">${escapeHTML(currentCase.type)}</span>
          <span class="status">${escapeHTML(currentCase.status)}</span>
        </div>
        <h3>${escapeHTML(currentCase.clientName)}</h3>
        <p>${escapeHTML(currentCase.story)}</p>
        <div class="card-meta">
          Pruebas: ${found}/${evidence.length}
          · Días restantes: ${currentCase.daysLeft}
          · Honorarios: ${currentCase.fee.toLocaleString("es-ES")} €
        </div>
        ${employee ? `<p class="assigned">Abogado asignado: ${escapeHTML(employee.name)}</p>` : ""}
        <div class="card-actions">${actions}</div>
      </article>
    `;
  }).join("");
}

function investigate(caseId, evidenceId) {
  socket.emit("investigateCase", { caseId, evidenceId });
}

function assignEmployee(caseId) {
  const employeeId = $("assign-" + caseId).value;

  if (!employeeId) {
    showToast("Selecciona un empleado.");
    return;
  }

  socket.emit("assignEmployee", { caseId, employeeId });
}

function holdTrial(caseId) {
  if (confirm("¿Quieres celebrar este juicio?")) {
    socket.emit("holdTrial", { caseId });
  }
}

function renderStaff() {
  const employees = gameState.company.employees;

  $("staffList").innerHTML = employees.length
    ? employees.map(employee => `
      <article class="game-card employee-card">
        <div class="employee-avatar">👔</div>
        <div>
          <h3>${escapeHTML(employee.name)}</h3>
          <p>${escapeHTML(employee.role)}</p>
          <div class="card-meta">
            Nivel ${employee.level} · ${employee.salary} €/día
          </div>
        </div>
      </article>
    `).join("")
    : `<div class="empty-state"><span>👥</span><h3>Tu equipo está vacío</h3><p>Contrata a tu primer empleado.</p></div>`;

  const offers = gameState.employeeOffers || [];

  $("employeeOffers").innerHTML = offers.length
    ? offers.map(employee => `
      <article class="game-card">
        <span class="tag">${escapeHTML(employee.role)}</span>
        <h3>${escapeHTML(employee.name)}</h3>
        <p>${employee.description || "Especialista jurídico."}</p>
        <div class="card-meta">
          Nivel ${employee.level} · Salario ${employee.salary} €/día
        </div>
        <button onclick="hireEmployee('${escapeHTML(employee.name)}')">
          Contratar · ${employee.salary * 2} €
        </button>
      </article>
    `).join("")
    : `<p>No hay nuevas contrataciones disponibles.</p>`;
}

function hireEmployee(name) {
  socket.emit("hireEmployee", { name });
}

function renderOffice() {
  const company = gameState.company;
  const cost = company.officeLevel * 2500;
  const capacity = company.officeLevel * 3;

  $("officeInfo").innerHTML = `
    <div class="office-banner">🏢</div>
    <h3>Bufete de nivel ${company.officeLevel}</h3>
    <p>Tu oficina puede albergar ${capacity} empleados.</p>
    <p>Empleados actuales: ${company.employees.length}/${capacity}</p>
    <p>Reputación: ${company.reputation}</p>
    <p>Dinero disponible: ${company.money.toLocaleString("es-ES")} €</p>
    <button onclick="upgradeOffice()">Ampliar oficina · ${cost.toLocaleString("es-ES")} €</button>
  `;
}

function upgradeOffice() {
  socket.emit("upgradeOffice");
}

function renderLog() {
  $("activityList").innerHTML = gameState.company.log.length
    ? gameState.company.log.map(message => `
      <div class="log-entry">📌 ${escapeHTML(message)}</div>
    `).join("")
    : "Todavía no hay actividad.";
}

function advanceDay() {
  if (confirm("¿Quieres avanzar al siguiente día? Se pagarán los salarios y avanzarán los plazos.")) {
    socket.emit("advanceDay");
  }
}

function showLocation(location) {
  const locations = {
    bufete: {
      title: "Tu bufete",
      text: "Gestiona clientes, empleados, expedientes y finanzas.",
      button: "Abrir bufete",
      action: () => showPage("office")
    },
    juzgados: {
      title: "Palacio de Justicia",
      text: "Aquí se celebran los juicios de tus expedientes preparados.",
      button: "Ver expedientes",
      action: () => showPage("cases")
    },
    comisaria: {
      title: "Comisaría",
      text: "Consulta información y organiza investigaciones relacionadas con tus casos.",
      button: "Investigar casos",
      action: () => showPage("cases")
    },
    banco: {
      title: "Banco Central",
      text: "Consulta las finanzas y el estado económico de tu bufete.",
      button: "Ver finanzas",
      action: () => showPage("office")
    },
    biblioteca: {
      title: "Biblioteca Jurídica",
      text: "Revisa las pruebas documentales de tus expedientes.",
      button: "Ver expedientes",
      action: () => showPage("cases")
    },
    empresas: {
      title: "Distrito Empresarial",
      text: "Una zona llena de posibles clientes y oportunidades de negocio.",
      button: "Ver clientes",
      action: () => showPage("clients")
    }
  };

  const place = locations[location];
  if (!place) return;

  $("locationPanel").innerHTML = `
    <p class="eyebrow">UBICACIÓN SELECCIONADA</p>
    <h3>${place.title}</h3>
    <p>${place.text}</p>
    <button id="locationAction">${place.button}</button>
  `;

  $("locationAction").onclick = place.action;
}

function copyRoomCode() {
  const code = gameState?.code;
  if (!code) return;

  navigator.clipboard.writeText(code)
    .then(() => showToast("Código copiado."))
    .catch(() => showToast("No se pudo copiar el código."));
}
