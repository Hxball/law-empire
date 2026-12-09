
const socket = io();

let game = null;
let selectedCaseId = null;
let roomId = null;

const $ = id => document.getElementById(id);

function notify(message) {
  const box = $("notification");
  box.textContent = message;
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 3500);
}

socket.on("connect", () => {
  if (roomId) socket.emit("requestState");
});

socket.on("joined", data => {
  roomId = data.roomId;
  $("roomCode").textContent = roomId;
  $("connectionScreen").classList.add("hidden");
  $("gameScreen").classList.remove("hidden");
});

socket.on("state", state => {
  game = state;

  if (
    !selectedCaseId ||
    !state.cases.some(c => c.id === selectedCaseId)
  ) {
    selectedCaseId = state.cases.length
      ? state.cases[0].id
      : null;
  }

  render();
});

socket.on("errorMessage", notify);
socket.on("actionMessage", notify);

$("createButton").addEventListener("click", () => {
  const playerName = $("playerName").value.trim() || "Abogado";
  const companyName = $("companyName").value.trim() || "Bufete Legal";
  const mode = $("companyMode").value;

  socket.emit("createRoom", {
    playerName,
    name: companyName,
    mode
  });
});

$("joinButton").addEventListener("click", () => {
  const playerName = $("playerName").value.trim() || "Abogado";
  const code = $("joinCode").value.trim().toUpperCase();

  if (!code) {
    notify("Escribe el código de la sala.");
    return;
  }

  socket.emit("joinRoom", {
    playerName,
    roomId: code
  });
});

function money(value) {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0
  }).format(value);
}

function clock(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

function render() {
  if (!game) return;

  $("companyNameDisplay").textContent = game.company.name;
  $("moneyDisplay").textContent = money(game.company.money);
  $("reputationDisplay").textContent = game.company.reputation;
  $("levelDisplay").textContent = game.company.level;
  $("dayDisplay").textContent = `DÍA ${game.day}`;
  $("clockDisplay").textContent = clock(game.minutes);

  const remaining = Math.max(0, game.remainingMinutes);
  const remainingText =
    `${Math.floor(remaining / 60)} h ${remaining % 60} min`;

  $("remainingDisplay").textContent = remainingText;
  $("remainingDisplay2").textContent = remainingText;

  const percent = Math.max(
    0,
    Math.min(100, (game.minutes / 1440) * 100)
  );

  $("timeProgress").style.width = `${percent}%`;

  $("playersDisplay").textContent =
    game.players.map(p => p.name).join(", ");

  renderClients();
  renderCases();
  renderEmployees();
  renderActivity();
  renderSelectedCase();
}

function renderClients() {
  const container = $("clientsList");

  if (!game.clients.length) {
    container.innerHTML = `
      <div class="empty">
        No hay clientes esperando. Llegarán nuevas solicitudes.
      </div>
    `;
    return;
  }

  container.innerHTML = game.clients.map(c => {
    const enoughTime =
      game.remainingMinutes >= c.estimatedHours * 60;

    return `
      <article class="client-card">
        <div class="card-top">
          <span class="tag">${escapeHTML(c.type)}</span>
          <span class="muted">${c.estimatedHours} horas estimadas</span>
        </div>

        <h3>${escapeHTML(c.title)}</h3>
        <p>${escapeHTML(c.description)}</p>

        <div class="client-info">
          <span>Cliente: <b>${escapeHTML(c.name)}</b></span>
          <span>Honorarios: <b>${money(c.fee)}</b></span>
        </div>

        <div class="client-info">
          <span>${escapeHTML(c.profession)}, ${c.age} años</span>
        </div>

        <div class="button-row">
          <button
            class="primary"
            data-accept="${c.id}"
            ${!enoughTime ? "disabled" : ""}
          >
            Aceptar cliente
          </button>

          <button class="secondary" data-reject="${c.id}">
            Rechazar
          </button>
        </div>

        ${
          !enoughTime
            ? `<p class="warning">No tienes tiempo suficiente para este caso hoy.</p>`
            : ""
        }
      </article>
    `;
  }).join("");

  container.querySelectorAll("[data-accept]").forEach(button => {
    button.addEventListener("click", () => {
      socket.emit("acceptClient", button.dataset.accept);
    });
  });

  container.querySelectorAll("[data-reject]").forEach(button => {
    button.addEventListener("click", () => {
      socket.emit("rejectClient", button.dataset.reject);
    });
  });
}

function renderCases() {
  const container = $("casesList");

  if (!game.cases.length) {
    container.innerHTML = `
      <div class="empty">Todavía no tienes expedientes.</div>
    `;
    return;
  }

  container.innerHTML = game.cases.map(c => {
    const selected =
      c.id === selectedCaseId ? "selected" : "";

    const statusNames = {
      active: "En curso",
      trial: "En juicio",
      delegated: "Delegado",
      won: "Ganado",
      lost: "Perdido"
    };

    return `
      <button class="case-list-item ${selected}" data-case="${c.id}">
        <span class="case-type">${escapeHTML(c.type)}</span>
        <strong>${escapeHTML(c.title)}</strong>
        <small>${statusNames[c.status] || c.status}</small>
      </button>
    `;
  }).join("");

  container.querySelectorAll("[data-case]").forEach(button => {
    button.addEventListener("click", () => {
      selectedCaseId = button.dataset.case;
      render();
    });
  });
}

function renderSelectedCase() {
  const container = $("caseDetail");

  const c = game.cases.find(
    item => item.id === selectedCaseId
  );

  if (!c) {
    container.innerHTML = `
      <div class="empty">
        Selecciona un expediente para abrir su carpeta.
      </div>
    `;
    return;
  }

  const evidenceHTML = c.evidence.length
    ? c.evidence.map(e => `
        <div class="evidence">
          <strong>${escapeHTML(e.name)}</strong>
          <p>${escapeHTML(e.description)}</p>
          <small>${escapeHTML(e.clue)}</small>
        </div>
      `).join("")
    : `
        <p class="muted">
          Todavía no has encontrado pruebas. Investiga el caso.
        </p>
      `;

  let actions = "";

  if (c.status === "active") {
    actions = `
      <div class="action-grid">
        <button class="action-button" data-action="interview">
          Hablar con el cliente
          <small>1 hora</small>
        </button>

        <button class="action-button" data-action="investigate">
          Investigar
          <small>2 horas</small>
        </button>

        <button class="action-button" data-action="witness">
          Hablar con el testigo
          <small>1 h 30 min</small>
        </button>

        <button class="action-button" data-action="prepare">
          Preparar el juicio
          <small>1 hora</small>
        </button>
      </div>

      <div class="button-row">
        <button class="primary" id="startTrialButton">
          Celebrar juicio · 3 horas
        </button>

        <button class="secondary" id="delegateButton">
          Delegar a un abogado
        </button>
      </div>
    `;
  }

  if (c.status === "trial" && c.trial && !c.trial.finished) {
    actions = `
      <div class="trial-box">
        <span class="tag">JUICIO EN CURSO</span>

        <h3>Interrogatorio del testigo</h3>

        <p>
          <b>${escapeHTML(c.witness.name)}</b>,
          ${escapeHTML(c.witness.role)}, declara:
        </p>

        <blockquote>
          «${escapeHTML(c.witness.contradiction)}»
        </blockquote>

        <p>El testigo también ha declarado:</p>

        <blockquote>
          «${escapeHTML(c.witness.statement)}»
        </blockquote>

        <h4>
          ¿Qué prueba presentarás para demostrar la contradicción?
        </h4>

        <div class="evidence-options">
          ${c.evidence.map(e => `
            <button
              class="evidence-choice"
              data-evidence="${e.id}"
            >
              ${escapeHTML(e.name)}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  if (c.status === "delegated") {
    actions = `
      <div class="notice">
        <h3>Expediente delegado</h3>
        <p>${escapeHTML(c.lawyerName)} está trabajando en este caso.</p>
        <p>Tiempo estimado restante: ${c.delegatedDays} día(s).</p>
      </div>
    `;
  }

  if (c.status === "won" || c.status === "lost") {
    actions = `
      <div class="result-box ${c.status}">
        <h3>${c.status === "won" ? "Caso ganado" : "Caso perdido"}</h3>
        <p>${escapeHTML(c.result || "")}</p>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="folder-heading">
      <div>
        <span class="tag">${escapeHTML(c.type)}</span>
        <h2>${escapeHTML(c.title)}</h2>
      </div>

      <span class="case-status">
        ${escapeHTML(c.status.toUpperCase())}
      </span>
    </div>

    <section class="folder-section">
      <h3>Descripción del caso</h3>
      <p>${escapeHTML(c.description)}</p>
      <p>${escapeHTML(c.story)}</p>
    </section>

    <section class="folder-section">
      <h3>Información del cliente</h3>

      <div class="info-grid">
        <div>
          <small>Nombre</small>
          <b>${escapeHTML(c.client.name)}</b>
        </div>

        <div>
          <small>Edad</small>
          <b>${c.client.age} años</b>
        </div>

        <div>
          <small>Profesión</small>
          <b>${escapeHTML(c.client.profession)}</b>
        </div>

        <div>
          <small>Honorarios</small>
          <b>${money(c.reward)}</b>
        </div>
      </div>
    </section>

    <section class="folder-section">
      <h3>Hechos a tener en cuenta</h3>
      <ul>
        ${c.facts.map(f => `<li>${escapeHTML(f)}</li>`).join("")}
      </ul>
    </section>

    <section class="folder-section">
      <h3>Pruebas encontradas (${c.evidence.length})</h3>
      ${evidenceHTML}
    </section>

    <section class="folder-section">
      <h3>Progreso del expediente</h3>

      <div class="progress-track">
        <div style="width:${c.progress}%"></div>
      </div>

      <small>
        ${c.progress}% completado ·
        Tiempo empleado:
        ${Math.floor(c.timeSpent / 60)} h
        ${c.timeSpent % 60} min
      </small>
    </section>

    <section class="folder-section">
      <h3>Acciones del abogado</h3>
      ${actions}
    </section>
  `;

  container.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      socket.emit("caseAction", {
        caseId: c.id,
        action: button.dataset.action
      });
    });
  });

  const trialButton = $("startTrialButton");

  if (trialButton) {
    trialButton.addEventListener("click", () => {
      socket.emit("startTrial", c.id);
    });
  }

  const delegateButton = $("delegateButton");

  if (delegateButton) {
    delegateButton.addEventListener("click", () => {
      socket.emit("delegateCase", {
        caseId: c.id
      });
    });
  }

  container.querySelectorAll("[data-evidence]").forEach(button => {
    button.addEventListener("click", () => {
      socket.emit("trialAnswer", {
        caseId: c.id,
        evidenceId: button.dataset.evidence
      });
    });
  });
}

function renderEmployees() {
  const container = $("employeesList");

  if (!game.employees.length) {
    container.innerHTML = `
      <div class="empty">
        Todavía no has contratado empleados.
      </div>
    `;
  } else {
    container.innerHTML = game.employees.map(e => `
      <article class="employee-card">
        <div class="employee-avatar">
          ${escapeHTML(e.name.charAt(0))}
        </div>

        <div>
          <strong>${escapeHTML(e.name)}</strong>
          <small>${escapeHTML(e.role)}</small>
          <small>${e.busy ? "Ocupado" : "Disponible"}</small>
        </div>

        <span class="salary">${money(e.salary)}/día</span>
      </article>
    `).join("");
  }

  $("hireLawyerButton").disabled =
    game.company.wins < 2;

  $("hireLawyerButton").textContent =
    game.company.wins < 2
      ? "Abogado · Desbloqueado con 2 victorias"
      : "Contratar abogado · 3.500 €";
}

function renderActivity() {
  $("activityList").innerHTML = game.activity.map(a => `
    <div class="activity-item">
      <span>${escapeHTML(a.time)}</span>
      <p>${escapeHTML(a.message)}</p>
    </div>
  `).join("");
}

document.querySelectorAll("[data-tab]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach(b => {
      b.classList.remove("active");
    });

    document.querySelectorAll(".tab-panel").forEach(panel => {
      panel.classList.add("hidden");
    });

    button.classList.add("active");
    $(button.dataset.tab).classList.remove("hidden");
  });
});

$("hireLawyerButton").addEventListener("click", () => {
  socket.emit("hireEmployee", "Abogado");
});

$("hireAssistantButton").addEventListener("click", () => {
  socket.emit("hireEmployee", "Asistente");
});

$("hireReceptionistButton").addEventListener("click", () => {
  socket.emit("hireEmployee", "Recepcionista");
});

$("hireAccountantButton").addEventListener("click", () => {
  socket.emit("hireEmployee", "Contable");
});

$("nextDayButton").addEventListener("click", () => {
  socket.emit("nextDay");
});
