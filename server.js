const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static("public"));
app.get("/health", (_req, res) => res.json({ ok: true }));

const rooms = new Map();

const CLIENTS = [
  {
    name: "Daniel Torres",
    type: "Civil",
    story: "Una empresa no le ha pagado varios meses de trabajo.",
    difficulty: 1,
    fee: 850,
    deadline: 4,
    evidence: ["Contrato firmado", "Correos de reclamación"]
  },
  {
    name: "Lucía Martín",
    type: "Laboral",
    story: "Cree que su despido no respetó el procedimiento.",
    difficulty: 2,
    fee: 1250,
    deadline: 5,
    evidence: ["Carta de despido", "Nóminas"]
  },
  {
    name: "Marcos Vidal",
    type: "Mercantil",
    story: "Un socio quiere quedarse con el control de su negocio.",
    difficulty: 3,
    fee: 2100,
    deadline: 6,
    evidence: ["Estatutos de la sociedad", "Acta de reunión"]
  },
  {
    name: "Elena Ruiz",
    type: "Civil",
    story: "Tiene un desacuerdo contractual con una empresa de reformas.",
    difficulty: 1,
    fee: 950,
    deadline: 4,
    evidence: ["Presupuesto", "Fotografías del trabajo"]
  },
  {
    name: "Andrés León",
    type: "Laboral",
    story: "Quiere revisar unas condiciones laborales que considera injustas.",
    difficulty: 2,
    fee: 1450,
    deadline: 5,
    evidence: ["Contrato laboral", "Registro horario"]
  },
  {
    name: "Clara Méndez",
    type: "Mercantil",
    story: "Su negocio recibió una reclamación por incumplimiento de contrato.",
    difficulty: 3,
    fee: 2300,
    deadline: 7,
    evidence: ["Contrato comercial", "Facturas"]
  }
];

const EMPLOYEES = [
  { name: "Irene Salas", role: "Abogada junior", skill: "research", level: 2, salary: 180 },
  { name: "Pablo Ríos", role: "Abogado litigante", skill: "trial", level: 2, salary: 230 },
  { name: "Marta Gil", role: "Negociadora", skill: "negotiation", level: 3, salary: 210 },
  { name: "Hugo Ferrer", role: "Abogado senior", skill: "trial", level: 4, salary: 390 },
  { name: "Nora Campos", role: "Investigadora", skill: "research", level: 4, salary: 320 }
];

function randomId() {
  return crypto.randomBytes(4).toString("hex");
}

function createCompany() {
  return {
    money: 5000,
    reputation: 0,
    employees: [],
    clients: [],
    cases: [],
    upgrades: 0,
    officeLevel: 1,
    log: ["Tu bufete ha abierto sus puertas."],
    nextClientAt: Date.now() + 12000
  };
}

function getCompany(room, player) {
  return room.mode === "shared" ? room.sharedCompany : player.company;
}

function addLog(company, message) {
  company.log.unshift(message);
  company.log = company.log.slice(0, 30);
}

function createRoomState(mode) {
  return {
    code: randomId().toUpperCase(),
    mode,
    day: 1,
    createdAt: Date.now(),
    players: [],
    sharedCompany: mode === "shared" ? createCompany() : null
  };
}

function makeClient() {
  const template = CLIENTS[Math.floor(Math.random() * CLIENTS.length)];
  return {
    id: randomId(),
    ...template,
    createdAt: Date.now()
  };
}

function getPublicState(room, player) {
  const company = getCompany(room, player);

  return {
    code: room.code,
    mode: room.mode,
    day: room.day,
    playerId: player.id,
    playerName: player.name,
    company: {
      money: company.money,
      reputation: company.reputation,
      employees: company.employees,
      clients: company.clients,
      cases: company.cases,
      upgrades: company.upgrades,
      officeLevel: company.officeLevel,
      log: company.log
    },
    players: room.players.map(p => ({
      name: p.name,
      id: p.id,
      online: true
    })),
    employeeOffers: EMPLOYEES.filter(
      e => !company.employees.some(owned => owned.name === e.name)
    )
  };
}

function emitRoom(room) {
  for (const player of room.players) {
    io.to(player.id).emit("gameState", getPublicState(room, player));
  }
}

function findPlayer(socket, room) {
  return room.players.find(p => p.id === socket.id);
}

function getRoomForSocket(socket) {
  for (const room of rooms.values()) {
    const player = findPlayer(socket, room);
    if (player) return { room, player };
  }
  return null;
}

function createCase(company, client) {
  const newCase = {
    id: randomId(),
    clientName: client.name,
    type: client.type,
    story: client.story,
    difficulty: client.difficulty,
    fee: client.fee,
    deadline: client.deadline,
    daysLeft: client.deadline,
    evidence: client.evidence.map((name, index) => ({
      id: randomId(),
      name,
      found: false
    })),
    status: "Investigación",
    assignedEmployee: null,
    result: null
  };

  company.cases.push(newCase);
  addLog(company, `Nuevo expediente abierto: ${client.name}.`);
}

io.on("connection", socket => {
  socket.on("createRoom", data => {
    const mode = data?.mode === "shared" ? "shared" : "independent";
    const name = String(data?.name || "Abogado").trim().slice(0, 20);

    const room = createRoomState(mode);
    const player = {
      id: socket.id,
      name: name || "Abogado",
      company: createCompany()
    };

    room.players.push(player);
    rooms.set(room.code, room);
    socket.join(room.code);

    socket.emit("roomCreated", { code: room.code });
    emitRoom(room);
  });

  socket.on("joinRoom", data => {
    const code = String(data?.code || "").trim().toUpperCase();
    const name = String(data?.name || "Abogado").trim().slice(0, 20);
    const room = rooms.get(code);

    if (!room) {
      socket.emit("gameError", "No existe esa empresa.");
      return;
    }

    if (room.players.length >= 6) {
      socket.emit("gameError", "La empresa está llena.");
      return;
    }

    const player = {
      id: socket.id,
      name: name || "Abogado",
      company: createCompany()
    };

    room.players.push(player);
    socket.join(room.code);

    addLog(getCompany(room, player), `${player.name} se ha unido al bufete.`);
    emitRoom(room);
  });

  socket.on("acceptClient", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const client = company.clients.find(c => c.id === data?.clientId);

    if (!client) return;

    company.clients = company.clients.filter(c => c.id !== client.id);
    createCase(company, client);
    addLog(company, `Has aceptado a ${client.name} como cliente.`);
    emitRoom(room);
  });

  socket.on("rejectClient", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const client = company.clients.find(c => c.id === data?.clientId);

    if (!client) return;

    company.clients = company.clients.filter(c => c.id !== client.id);
    addLog(company, `Has rechazado el caso de ${client.name}.`);
    emitRoom(room);
  });

  socket.on("investigateCase", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const currentCase = company.cases.find(c => c.id === data?.caseId);

    if (!currentCase || currentCase.status !== "Investigación") return;

    const evidence = currentCase.evidence.find(e => e.id === data?.evidenceId);
    if (!evidence || evidence.found) return;

    evidence.found = true;
    addLog(company, `Has conseguido una prueba para el caso de ${currentCase.clientName}.`);

    if (currentCase.evidence.every(e => e.found)) {
      currentCase.status = "Listo para juicio";
      addLog(company, `El expediente de ${currentCase.clientName} está listo para juicio.`);
    }

    emitRoom(room);
  });

  socket.on("assignEmployee", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const currentCase = company.cases.find(c => c.id === data?.caseId);
    const employee = company.employees.find(e => e.id === data?.employeeId);

    if (!currentCase || !employee || currentCase.status === "Finalizado") return;

    currentCase.assignedEmployee = employee.id;
    addLog(company, `${employee.name} ha sido asignado al caso de ${currentCase.clientName}.`);
    emitRoom(room);
  });

  socket.on("holdTrial", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const currentCase = company.cases.find(c => c.id === data?.caseId);

    if (!currentCase || currentCase.status !== "Listo para juicio") return;

    const foundEvidence = currentCase.evidence.filter(e => e.found).length;
    const employee = company.employees.find(e => e.id === currentCase.assignedEmployee);
    const skillBonus = employee?.skill === "trial" ? employee.level * 5 : 0;
    const score = foundEvidence * 22 + skillBonus + company.reputation;
    const target = currentCase.difficulty * 35 + 15;
    const won = score >= target;

    currentCase.status = "Finalizado";
    currentCase.result = won ? "Victoria" : "Derrota";

    if (won) {
      company.money += currentCase.fee;
      company.reputation += 8 + currentCase.difficulty * 2;
      addLog(company, `¡Has ganado el juicio de ${currentCase.clientName}! +${currentCase.fee} €.`);
    } else {
      company.reputation = Math.max(0, company.reputation - 3);
      addLog(company, `Has perdido el juicio de ${currentCase.clientName}.`);
    }

    emitRoom(room);
  });

  socket.on("hireEmployee", data => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const offer = EMPLOYEES.find(e => e.name === data?.name);

    if (!offer || company.employees.some(e => e.name === offer.name)) return;

    if (company.employees.length >= company.officeLevel * 3) {
      socket.emit("gameError", "No tienes espacio para más empleados. Mejora tu oficina.");
      return;
    }

    if (company.money < offer.salary * 2) {
      socket.emit("gameError", "No tienes suficiente dinero para contratar a este empleado.");
      return;
    }

    company.money -= offer.salary * 2;
    company.employees.push({
      ...offer,
      id: randomId()
    });

    addLog(company, `Has contratado a ${offer.name}.`);
    emitRoom(room);
  });

  socket.on("upgradeOffice", () => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;
    const company = getCompany(room, player);
    const cost = company.officeLevel * 2500;

    if (company.money < cost) {
      socket.emit("gameError", `Necesitas ${cost} € para ampliar la oficina.`);
      return;
    }

    company.money -= cost;
    company.officeLevel++;
    addLog(company, `¡Has ampliado tu bufete al nivel ${company.officeLevel}!`);
    emitRoom(room);
  });

  socket.on("advanceDay", () => {
    const found = getRoomForSocket(socket);
    if (!found) return;

    const { room, player } = found;

    if (room.mode === "shared" && room.players[0].id !== socket.id) {
      socket.emit("gameError", "Solo el anfitrión puede avanzar el día.");
      return;
    }

    room.day++;

    const companies = room.mode === "shared"
      ? [room.sharedCompany]
      : room.players.map(p => p.company);

    for (const company of companies) {
      const salaries = company.employees.reduce((sum, e) => sum + e.salary, 0);
      company.money -= salaries;

      if (salaries > 0) {
        addLog(company, `Has pagado ${salaries} € en salarios.`);
      }

      for (const currentCase of company.cases) {
        if (currentCase.status !== "Finalizado") {
          currentCase.daysLeft--;

          if (currentCase.daysLeft <= 0) {
            currentCase.status = "Finalizado";
            currentCase.result = "Plazo vencido";
            company.reputation = Math.max(0, company.reputation - 5);
            addLog(company, `Ha vencido el plazo del caso de ${currentCase.clientName}.`);
          }
        }
      }

      if (Date.now() >= company.nextClientAt) {
        const client = makeClient();
        company.clients.push(client);
        company.nextClientAt = Date.now() + 30000;
        addLog(company, `Ha llegado un nuevo cliente: ${client.name}.`);
      }
    }

    emitRoom(room);
  });

  socket.on("disconnect", () => {
    for (const [code, room] of rooms.entries()) {
      room.players = room.players.filter(p => p.id !== socket.id);

      if (room.players.length === 0) {
        rooms.delete(code);
      } else {
        emitRoom(room);
      }
    }
  });
});

// Genera clientes automáticamente cada cierto tiempo.
setInterval(() => {
  for (const room of rooms.values()) {
    const companies = room.mode === "shared"
      ? [room.sharedCompany]
      : room.players.map(p => p.company);

    for (const company of companies) {
      if (Date.now() >= company.nextClientAt && company.clients.length < 5) {
        const client = makeClient();
        company.clients.push(client);
        company.nextClientAt = Date.now() + 30000;
        addLog(company, `Ha llegado un nuevo cliente: ${client.name}.`);
      }
    }

    emitRoom(room);
  }
}, 5000);

server.listen(PORT, () => {
  console.log(`Law Empire funcionando en el puerto ${PORT}`);
});
