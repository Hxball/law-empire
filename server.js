
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const rooms = new Map();

const templates = [
  {
    type: "Civil",
    title: "El contrato desaparecido",
    description: "Un cliente afirma que una empresa ha incumplido un contrato firmado hace varios meses.",
    story: "Daniel Martín asegura que entregó un proyecto completo, pero la empresa se niega a pagarle.",
    objective: "Demostrar que el trabajo fue entregado y que existe una obligación de pago.",
    difficulty: 2,
    fee: 1800,
    evidence: [
      { name: "Contrato firmado", description: "Documento con las condiciones del acuerdo." },
      { name: "Correo de entrega", description: "Mensaje que confirma la entrega del proyecto." },
      { name: "Factura pendiente", description: "Factura emitida y todavía sin pagar." }
    ],
    witness: {
      name: "Javier Ortega",
      role: "Antiguo empleado",
      statement: "Vi cómo Daniel entregó el proyecto a la empresa.",
      correctEvidence: "Correo de entrega"
    }
  },
  {
    type: "Laboral",
    title: "Despido inesperado",
    description: "Una trabajadora sostiene que fue despedida sin una explicación válida.",
    story: "Laura Sánchez trabajó durante años en una empresa y recibió una carta de despido inesperada.",
    objective: "Aclarar las circunstancias del despido y comprobar la documentación.",
    difficulty: 3,
    fee: 2400,
    evidence: [
      { name: "Carta de despido", description: "Documento entregado a la trabajadora." },
      { name: "Registro laboral", description: "Historial de horarios y jornadas." },
      { name: "Conversaciones internas", description: "Mensajes entre responsables." }
    ],
    witness: {
      name: "Marta Ruiz",
      role: "Compañera de trabajo",
      statement: "Laura siempre cumplía con sus obligaciones.",
      correctEvidence: "Registro laboral"
    }
  },
  {
    type: "Mercantil",
    title: "La sociedad dividida",
    description: "Dos socios discrepan sobre la propiedad de una parte de su empresa.",
    story: "Un socio afirma que el otro modificó las condiciones de la sociedad sin su consentimiento.",
    objective: "Determinar qué acuerdos fueron aceptados y cuáles no.",
    difficulty: 3,
    fee: 3200,
    evidence: [
      { name: "Escritura de sociedad", description: "Documento original de constitución." },
      { name: "Acta de reunión", description: "Registro de una reunión entre los socios." },
      { name: "Registro de cambios", description: "Historial de modificaciones empresariales." }
    ],
    witness: {
      name: "Álvaro Campos",
      role: "Contable",
      statement: "Los cambios fueron registrados después de la reunión.",
      correctEvidence: "Registro de cambios"
    }
  },
  {
    type: "Penal",
    title: "El almacén cerrado",
    description: "Un trabajador ha sido acusado de sustraer material de un almacén.",
    story: "El acusado sostiene que tenía autorización para retirar los objetos.",
    objective: "Comprobar las autorizaciones y reconstruir los hechos.",
    difficulty: 4,
    fee: 4000,
    evidence: [
      { name: "Registro de acceso", description: "Historial de entradas al almacén." },
      { name: "Autorización escrita", description: "Documento de permiso firmado." },
      { name: "Inventario", description: "Listado de material de la empresa." }
    ],
    witness: {
      name: "Pedro Salas",
      role: "Encargado del almacén",
      statement: "No recuerdo haber autorizado aquella retirada.",
      correctEvidence: "Autorización escrita"
    }
  }
];

let nextId = 1;

function id() {
  return String(nextId++);
}

function makeClient() {
  const t = templates[Math.floor(Math.random() * templates.length)];
  const names = [
    "Daniel Martín",
    "Laura Sánchez",
    "Javier Torres",
    "Marta Ruiz",
    "Carlos Vega",
    "Lucía Romero",
    "Álvaro Campos",
    "Paula Medina"
  ];

  return {
    id: id(),
    name: names[Math.floor(Math.random() * names.length)],
    age: 25 + Math.floor(Math.random() * 40),
    type: t.type,
    title: t.title,
    description: t.description,
    story: t.story,
    objective: t.objective,
    difficulty: t.difficulty,
    fee: t.fee,
    status: "waiting",
    dialogue: [
      t.story,
      "Necesito que alguien estudie mi situación y me ayude a resolverla."
    ],
    template: t
  };
}

function makeCompany(name) {
  return {
    name: name || "Nuevo Bufete",
    money: 5000,
    reputation: 0,
    day: 1,
    minutes: 8 * 60,
    staff: [
      {
        id: id(),
        name: name || "Abogado principal",
        role: "Abogado principal",
        specialty: "General",
        skill: 2,
        salary: 0,
        busy: false
      }
    ],
    clients: [makeClient(), makeClient()],
    cases: [],
    log: [
      { day: 1, message: "Se ha inaugurado el bufete." }
    ],
    stats: { won: 0, lost: 0 },
    officeLevel: 1,
    capacity: 3
  };
}

function getCompany(room, socketId) {
  if (room.mode === "shared") return room.companies.shared;
  return room.companies[socketId] || null;
}

function publicCompany(company) {
  return JSON.parse(JSON.stringify(company));
}

function publicState(room) {
  const companies = {};

  if (room.mode === "shared") {
    companies.shared = publicCompany(room.companies.shared);
  } else {
    for (const p of room.players) {
      if (room.companies[p.id]) {
        companies[p.id] = publicCompany(room.companies[p.id]);
      }
    }
  }

  return {
    code: room.code,
    mode: room.mode,
    host: room.host,
    players: room.players,
    companies
  };
}

function updateRoom(room) {
  io.to(room.code).emit("state", publicState(room));
}

function notice(socket, message, type = "success") {
  socket.emit("notice", { message, type });
}

function addLog(company, message) {
  company.log.unshift({
    day: company.day,
    message
  });

  company.log = company.log.slice(0, 40);
}

function spendTime(company, minutes) {
  if (company.minutes + minutes > 24 * 60) {
    return false;
  }

  company.minutes += minutes;
  return true;
}

function clockTick(room) {
  const companies = room.mode === "shared"
    ? [room.companies.shared]
    : Object.values(room.companies);

  for (const company of companies) {
    company.minutes++;

    if (company.minutes >= 24 * 60) {
      company.minutes = 0;
      company.day++;

      const salaries = company.staff.reduce(
        (sum, s) => sum + (s.salary || 0),
        0
      );

      company.money -= salaries;
      addLog(company, `Comienza el día ${company.day}. Nóminas pagadas: ${salaries} €.`);

      if (company.money < 0) company.money = 0;

      if (company.clients.filter(c => c.status === "waiting").length < 5) {
        company.clients.push(makeClient());
        addLog(company, "Ha llegado un nuevo cliente a recepción.");
      }

      for (const c of company.cases) {
        if (c.status === "active" && c.deadline < company.day) {
          c.status = "expired";
          c.result = "El plazo del caso ha terminado.";
          addLog(company, `Ha vencido el plazo del expediente ${c.title}.`);
        }
      }
    }
  }

  updateRoom(room);
}

function findCase(company, caseId) {
  return company.cases.find(c => c.id === caseId && c.status === "active");
}

io.on("connection", socket => {
  socket.on("createRoom", data => {
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();

    const room = {
      code,
      mode: data.mode === "independent" ? "independent" : "shared",
      host: socket.id,
      players: [{
        id: socket.id,
        name: String(data.name || "Abogado").slice(0, 18)
      }],
      companies: {}
    };

    if (room.mode === "shared") {
      room.companies.shared = makeCompany(data.name);
    } else {
      room.companies[socket.id] = makeCompany(data.name);
    }

    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      code,
      mode: room.mode
    });

    updateRoom(room);
  });

  socket.on("joinRoom", data => {
    const code = String(data.code || "").toUpperCase();
    const room = rooms.get(code);

    if (!room) {
      notice(socket, "No existe esa empresa.", "error");
      return;
    }

    if (room.players.length >= 6) {
      notice(socket, "La sala está completa.", "error");
      return;
    }

    room.players.push({
      id: socket.id,
      name: String(data.name || "Abogado").slice(0, 18)
    });

    if (room.mode === "independent") {
      room.companies[socket.id] = makeCompany(data.name);
    }

    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      code,
      mode: room.mode
    });

    updateRoom(room);
  });

  function withCompany(fn) {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;

    const company = getCompany(room, socket.id);
    if (!company) return;

    fn(room, company);
    updateRoom(room);
  }

  socket.on("acceptClient", data => withCompany((room, company) => {
    const client = company.clients.find(c => c.id === data.clientId);

    if (!client || client.status !== "waiting") return;

    if (company.minutes >= 22 * 60) {
      notice(socket, "No queda tiempo suficiente para atender un nuevo caso.", "error");
      return;
    }

    if (company.money < 0) return;

    const t = client.template;

    client.status = "accepted";

    const newCase = {
      id: id(),
      clientId: client.id,
      clientName: client.name,
      title: client.title,
      type: client.type,
      description: client.description,
      story: client.story,
      objective: client.objective,
      difficulty: client.difficulty,
      fee: client.fee,
      status: "active",
      deadline: company.day + 3,
      evidence: t.evidence.map(e => ({
        ...e,
        found: false
      })),
      witness: { ...t.witness },
      interviewed: false,
      investigated: false,
      interrogated: false,
      prepared: false,
      trialStarted: false,
      assigned: null,
      result: null
    };

    company.cases.push(newCase);
    company.money += client.fee;
    addLog(company, `Se ha aceptado el caso: ${client.title}.`);
    spendTime(company, 30);

    notice(socket, "Cliente aceptado. Se ha creado su expediente.");
  }));

  socket.on("rejectClient", data => withCompany((room, company) => {
    const client = company.clients.find(c => c.id === data.clientId);
    if (!client || client.status !== "waiting") return;

    client.status = "rejected";
    addLog(company, `Se ha rechazado al cliente ${client.name}.`);
    notice(socket, "Cliente rechazado.");
  }));

  socket.on("caseAction", data => withCompany((room, company) => {
    const c = findCase(company, data.caseId);
    if (!c) return;

    const costs = {
      interview: 30,
      investigate: 90,
      interrogate: 60,
      consult: 20,
      prepare: 60
    };

    const cost = costs[data.action];
    if (!cost) return;

    if (company.minutes + cost > 24 * 60) {
      notice(socket, "No tienes tiempo suficiente para realizar esta acción hoy.", "error");
      return;
    }

    if (data.action === "interview") {
      if (c.interviewed) return notice(socket, "Ya has entrevistado al cliente.", "error");
      c.interviewed = true;
      addLog(company, `Entrevista completada: ${c.clientName}.`);
    }

    if (data.action === "investigate") {
      if (c.investigated) return notice(socket, "Ya has realizado la investigación inicial.", "error");

      c.investigated = true;
      c.evidence[0].found = true;
      addLog(company, `Se ha encontrado una prueba en ${c.title}.`);
    }

    if (data.action === "interrogate") {
      if (c.interrogated) return notice(socket, "Ya has interrogado al testigo.", "error");

      c.interrogated = true;
      c.evidence[1].found = true;
      addLog(company, `Se ha obtenido una declaración para ${c.title}.`);
    }

    if (data.action === "consult") {
      const missing = c.evidence.find(e => !e.found);
      if (!missing) return notice(socket, "Ya has consultado todas las pruebas disponibles.", "error");

      missing.found = true;
      addLog(company, `Se ha incorporado la prueba: ${missing.name}.`);
    }

    if (data.action === "prepare") {
      if (c.prepared) return notice(socket, "El juicio ya está preparado.", "error");

      if (!c.interviewed || !c.investigated || !c.interrogated) {
        return notice(socket, "Antes debes entrevistar, investigar e interrogar.", "error");
      }

      c.prepared = true;
      addLog(company, `El juicio de ${c.title} está preparado.`);
    }

    spendTime(company, cost);
    notice(socket, "Acción completada.");
  }));

  socket.on("assignStaff", data => withCompany((room, company) => {
    const c = findCase(company, data.caseId);
    const staff = company.staff.find(s => s.id === data.staffMemberId);

    if (!c || !staff) return;

    if (staff.busy) {
      notice(socket, "Ese empleado ya está ocupado.", "error");
      return;
    }

    c.assigned = staff.id;
    addLog(company, `${staff.name} ha sido asignado a ${c.title}.`);
  }));

  socket.on("hireStaff", data => withCompany((room, company) => {
    const candidates = {
      "Sofía Navarro": ["Abogada", "Juicios", 3, 180],
      "Marcos León": ["Investigador", "Investigación", 3, 155],
      "Eva Molina": ["Asistente", "Organización", 2, 95],
      "Adrián Vega": ["Abogado", "Negociación", 2, 130],
      "Paula Gil": ["Abogada", "Mercantil", 4, 240],
      "Carla Núñez": ["Investigadora", "Investigación", 4, 220]
    };

    const candidate = candidates[data.staffId];
    if (!candidate) return;

    if (company.staff.length >= company.capacity + 1) {
      notice(socket, "No tienes espacio suficiente en el bufete.", "error");
      return;
    }

    if (company.staff.some(s => s.name === data.staffId)) {
      notice(socket, "Ya has contratado a esa persona.", "error");
      return;
    }

    const cost = candidate[3] * 2;

    if (company.money < cost) {
      notice(socket, "No tienes dinero suficiente.", "error");
      return;
    }

    company.money -= cost;

    company.staff.push({
      id: id(),
      name: data.staffId,
      role: candidate[0],
      specialty: candidate[1],
      skill: candidate[2],
      salary: candidate[3],
      busy: false
    });

    addLog(company, `Se ha contratado a ${data.staffId}.`);
    notice(socket, "Empleado contratado.");
  }));

  socket.on("upgradeOffice", () => withCompany((room, company) => {
    const cost = company.officeLevel * 1800;

    if (company.money < cost) {
      notice(socket, "No tienes dinero suficiente.", "error");
      return;
    }

    company.money -= cost;
    company.officeLevel++;
    company.capacity += 2;

    addLog(company, `El bufete ha mejorado a nivel ${company.officeLevel}.`);
  }));

  socket.on("startTrial", data => withCompany((room, company) => {
    const c = findCase(company, data.caseId);
    if (!c) return;

    if (!c.prepared) {
      notice(socket, "Primero debes preparar el juicio.", "error");
      return;
    }

    if (c.trialStarted) return;

    c.trialStarted = true;
    addLog(company, `Ha comenzado el juicio de ${c.title}.`);
    updateRoom(room);
  }));

  socket.on("resolveTrial", data => withCompany((room, company) => {
    const c = findCase(company, data.caseId);
    if (!c || !c.trialStarted) return;

    const correct = c.evidence.filter(e => e.found).length;
    const required = c.difficulty >= 4 ? 3 : 2;
    const won = correct >= required;

    c.status = won ? "won" : "lost";
    c.result = won
      ? "La defensa ha conseguido demostrar su argumento."
      : "La defensa no ha reunido pruebas suficientes.";

    c.trialStarted = false;

    if (won) {
      company.stats.won++;
      company.reputation += 10 + c.difficulty * 3;
      company.money += Math.round(c.fee * 0.5);
    } else {
      company.stats.lost++;
      company.reputation = Math.max(0, company.reputation - 5);
    }

    addLog(company, `${won ? "Victoria" : "Derrota"} judicial: ${c.title}.`);
    notice(socket, won ? "¡Has ganado el juicio!" : "Has perdido el juicio.", won ? "success" : "error");
  }));

  socket.on("advanceDay", () => withCompany((room, company) => {
    company.minutes = 24 * 60 - 1;
    notice(socket, "Finalizando jornada...");
  }));

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    if (!room) return;

    room.players = room.players.filter(p => p.id !== socket.id);

    if (room.mode === "independent") {
      delete room.companies[socket.id];
    }

    if (room.players.length === 0) {
      rooms.delete(code);
    } else {
      if (room.host === socket.id) {
        room.host = room.players[0].id;
      }

      updateRoom(room);
    }
  });
});

// Un minuto de juego por segundo real.
// Un día de 24 horas de juego dura 24 minutos reales.
setInterval(() => {
  for (const room of rooms.values()) {
    clockTick(room);
  }
}, 1000);

server.listen(PORT, () => {
  console.log(`LAW EMPIRE activo en el puerto ${PORT}`);
});
