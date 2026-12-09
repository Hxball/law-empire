
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const rooms = new Map();

const CASE_TYPES = [
  {
    type: "Civil",
    title: "El contrato desaparecido",
    description: "Una pequeña empresa asegura que su socio ha incumplido un contrato y reclama una compensación.",
    client: "Daniel Ortega",
    profession: "Empresario",
    age: 38,
    story: "Daniel afirma que entregó un pedido completo, pero la otra parte niega haberlo recibido. Necesitas averiguar qué ocurrió realmente.",
    facts: [
      "El contrato se firmó hace tres semanas.",
      "El pedido tenía que entregarse un lunes.",
      "La otra empresa niega haber recibido la mercancía."
    ],
    evidence: [
      { id: "contrato", name: "Copia del contrato", description: "El contrato establece que la entrega debía realizarse el lunes.", clue: "La fecha de entrega es importante." },
      { id: "recibo", name: "Recibo de transporte", description: "El transportista registró una entrega el lunes a las 16:20.", clue: "Confirma que hubo una entrega." },
      { id: "correo", name: "Correo electrónico", description: "El socio escribió: «Lo recibimos todo, hablaremos mañana».", clue: "Contradice la versión del socio." }
    ],
    witness: {
      name: "Marcos Vidal",
      role: "Transportista",
      statement: "Entregué el pedido el lunes por la tarde. Una persona de la empresa firmó el recibo.",
      contradiction: "No recibimos ningún pedido.",
      correctEvidence: "recibo"
    },
    duration: 5,
    reward: 1800
  },
  {
    type: "Laboral",
    title: "El despido inesperado",
    description: "Una trabajadora cree que su despido fue injustificado y quiere reclamar.",
    client: "Lucía Romero",
    profession: "Diseñadora",
    age: 29,
    story: "Lucía trabajó durante cuatro años en una empresa. Fue despedida después de una discusión con su supervisor. La empresa asegura que había faltado repetidamente.",
    facts: [
      "Lucía llevaba cuatro años trabajando allí.",
      "El despido se comunicó por escrito.",
      "La empresa menciona varias ausencias."
    ],
    evidence: [
      { id: "carta", name: "Carta de despido", description: "La carta indica que el motivo fueron ausencias injustificadas.", clue: "La empresa debe justificar sus acusaciones." },
      { id: "registro", name: "Registro de asistencia", description: "El registro muestra que Lucía acudió a trabajar todos los días señalados.", clue: "Contradice el motivo del despido." },
      { id: "mensaje", name: "Mensaje del supervisor", description: "El supervisor escribió que quería despedirla después de la discusión.", clue: "Puede revelar el verdadero motivo." }
    ],
    witness: {
      name: "Elena Cruz",
      role: "Compañera de trabajo",
      statement: "Lucía estuvo trabajando todos los días que aparecen en la carta.",
      contradiction: "Lucía faltó varias veces sin avisar.",
      correctEvidence: "registro"
    },
    duration: 4,
    reward: 1500
  },
  {
    type: "Penal",
    title: "La noche del museo",
    description: "Un visitante ha sido acusado de dañar una obra de arte. Asegura que es inocente.",
    client: "Álvaro Méndez",
    profession: "Estudiante",
    age: 24,
    story: "Una escultura apareció dañada durante una exposición. Álvaro fue identificado cerca de la sala, pero afirma que no estuvo allí cuando ocurrió.",
    facts: [
      "El museo tenía cámaras de seguridad.",
      "La exposición cerró a las 21:00.",
      "Álvaro tenía una entrada válida."
    ],
    evidence: [
      { id: "entrada", name: "Entrada del museo", description: "La entrada confirma que Álvaro visitó el museo aquella tarde.", clue: "Demuestra que estuvo en el museo, pero no que dañara la obra." },
      { id: "camara", name: "Grabación de seguridad", description: "La grabación muestra que Álvaro salió antes del incidente.", clue: "Puede demostrar que no estaba en la sala." },
      { id: "informe", name: "Informe de seguridad", description: "El informe sitúa el daño después del cierre de la exposición.", clue: "La hora del incidente es fundamental." }
    ],
    witness: {
      name: "Sergio León",
      role: "Guardia de seguridad",
      statement: "Vi a Álvaro salir del museo antes de que se produjera el incidente.",
      contradiction: "Álvaro seguía dentro del museo cuando ocurrió el daño.",
      correctEvidence: "camara"
    },
    duration: 6,
    reward: 2400
  },
  {
    type: "Mercantil",
    title: "La factura duplicada",
    description: "Una empresa ha recibido dos facturas por un mismo servicio.",
    client: "Marta Salas",
    profession: "Directora comercial",
    age: 42,
    story: "Marta asegura que su empresa pagó una factura, pero el proveedor exige un segundo pago. Hay que revisar los documentos.",
    facts: [
      "El servicio se contrató una sola vez.",
      "La primera factura fue pagada.",
      "El proveedor exige un segundo pago."
    ],
    evidence: [
      { id: "factura", name: "Primera factura", description: "Documento original del servicio contratado.", clue: "Permite comparar los datos." },
      { id: "pago", name: "Justificante bancario", description: "El banco confirma el pago de la primera factura.", clue: "Demuestra que ya se pagó." },
      { id: "duplicado", name: "Segunda factura", description: "La segunda factura tiene el mismo número que la primera.", clue: "Hay una duplicación documental." }
    ],
    witness: {
      name: "Pablo Ríos",
      role: "Contable",
      statement: "El sistema generó dos documentos con el mismo número de factura.",
      contradiction: "La segunda factura corresponde a un servicio diferente.",
      correctEvidence: "duplicado"
    },
    duration: 4,
    reward: 1700
  }
];

function id() {
  return crypto.randomBytes(5).toString("hex");
}

function addActivity(room, message) {
  room.activity.unshift({
    id: id(),
    message,
    time: new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit"
    })
  });
  room.activity = room.activity.slice(0, 30);
}

function makeClient() {
  const template = CASE_TYPES[Math.floor(Math.random() * CASE_TYPES.length)];
  return {
    id: id(),
    name: template.client,
    type: template.type,
    title: template.title,
    description: template.description,
    profession: template.profession,
    age: template.age,
    estimatedHours: template.duration,
    fee: template.reward,
    template
  };
}

function makeRoom(name, mode) {
  const room = {
    id: id().toUpperCase().slice(0, 6),
    mode: mode || "independent",
    players: [],
    company: {
      name: name || "Bufete Legal",
      money: 10000,
      reputation: 0,
      wins: 0,
      losses: 0,
      level: 1
    },
    clients: [],
    cases: [],
    employees: [],
    activity: [],
    day: 1,
    minutes: 0,
    lastClientAt: Date.now()
  };

  room.clients.push(makeClient());
  room.clients.push(makeClient());
  addActivity(room, "El bufete ha abierto sus puertas.");
  return room;
}

function getRoom(socket) {
  for (const room of rooms.values()) {
    if (room.players.some(p => p.id === socket.id)) return room;
  }
  return null;
}

function publicState(room) {
  return {
    id: room.id,
    mode: room.mode,
    players: room.players.map(p => ({ name: p.name })),
    company: room.company,
    clients: room.clients.map(c => ({
      id: c.id,
      name: c.name,
      type: c.type,
      title: c.title,
      description: c.description,
      profession: c.profession,
      age: c.age,
      estimatedHours: c.estimatedHours,
      fee: c.fee
    })),
    cases: room.cases,
    employees: room.employees,
    activity: room.activity,
    day: room.day,
    minutes: room.minutes,
    remainingMinutes: 1440 - room.minutes
  };
}

function emitRoom(room) {
  io.to(room.id).emit("state", publicState(room));
}

function spendTime(room, minutes) {
  if (room.minutes + minutes > 1440) return false;
  room.minutes += minutes;
  return true;
}

function closeDay(room) {
  room.day++;
  room.minutes = 0;

  room.cases.forEach(c => {
    if (c.status === "delegated" && c.delegatedDays > 0) {
      c.delegatedDays--;

      if (c.delegatedDays <= 0) {
        c.status = "won";
        c.result = "El abogado encargado ha resuelto el caso satisfactoriamente.";
        room.company.money += c.reward;
        room.company.reputation += 5;
        room.company.wins++;

        const lawyer = room.employees.find(e => e.name === c.lawyerName);
        if (lawyer) lawyer.busy = false;

        addActivity(room, `El abogado ${c.lawyerName} ha ganado: ${c.title}.`);
      }
    }
  });

  addActivity(room, `Ha comenzado el día ${room.day}.`);
}

function finishCase(room, c, won) {
  c.status = won ? "won" : "lost";
  c.result = won
    ? "Has conseguido demostrar tu argumento y ganar el caso."
    : "No has conseguido demostrar tu argumento. El caso se ha perdido.";

  if (won) {
    room.company.money += c.reward;
    room.company.reputation += 8;
    room.company.wins++;
  } else {
    room.company.reputation = Math.max(0, room.company.reputation - 3);
    room.company.losses++;
  }

  room.company.level = 1 + Math.floor(room.company.wins / 2);
  addActivity(room, `${won ? "Caso ganado" : "Caso perdido"}: ${c.title}.`);
}

function findCase(room, caseId) {
  return room.cases.find(c => c.id === caseId);
}

io.on("connection", socket => {
  socket.on("createRoom", data => {
    const room = makeRoom(data?.name, data?.mode);
    rooms.set(room.id, room);

    room.players.push({
      id: socket.id,
      name: data?.playerName || "Abogado"
    });

    socket.join(room.id);
    socket.emit("joined", { roomId: room.id });
    emitRoom(room);
  });

  socket.on("joinRoom", data => {
    const room = rooms.get(String(data?.roomId || "").toUpperCase());

    if (!room) {
      socket.emit("errorMessage", "No existe esa sala.");
      return;
    }

    if (room.players.length >= 6) {
      socket.emit("errorMessage", "La sala está llena.");
      return;
    }

    room.players.push({
      id: socket.id,
      name: data?.playerName || "Abogado"
    });

    socket.join(room.id);
    socket.emit("joined", { roomId: room.id });
    addActivity(room, `${data?.playerName || "Un jugador"} se ha unido al bufete.`);
    emitRoom(room);
  });

  socket.on("requestState", () => {
    const room = getRoom(socket);
    if (room) socket.emit("state", publicState(room));
  });

  socket.on("acceptClient", clientId => {
    const room = getRoom(socket);
    if (!room) return;

    const client = room.clients.find(c => c.id === clientId);
    if (!client) return;

    const required = client.estimatedHours * 60;

    if (room.minutes + required > 1440) {
      socket.emit("errorMessage", "No queda tiempo suficiente para aceptar este caso hoy.");
      return;
    }

    room.clients = room.clients.filter(c => c.id !== clientId);

    const c = client.template;

    room.cases.unshift({
      id: id(),
      title: c.title,
      type: c.type,
      description: c.description,
      story: c.story,
      client: {
        name: client.name,
        age: client.age,
        profession: client.profession
      },
      facts: [...c.facts],
      evidence: [],
      availableEvidence: c.evidence.map(e => ({ ...e })),
      witness: { ...c.witness },
      duration: c.duration,
      timeSpent: 0,
      reward: c.reward,
      status: "active",
      progress: 0,
      interviewed: false,
      investigated: false,
      witnessQuestioned: false,
      prepared: false,
      trial: null,
      result: null
    });

    addActivity(room, `Nuevo expediente abierto: ${c.title}.`);
    emitRoom(room);
  });

  socket.on("rejectClient", clientId => {
    const room = getRoom(socket);
    if (!room) return;

    room.clients = room.clients.filter(c => c.id !== clientId);
    addActivity(room, "Se ha rechazado una solicitud de cliente.");
    emitRoom(room);
  });

  socket.on("caseAction", data => {
    const room = getRoom(socket);
    if (!room) return;

    const c = findCase(room, data?.caseId);
    if (!c || c.status !== "active") return;

    const actions = {
      interview: {
        cost: 60,
        run() {
          c.interviewed = true;
          c.progress += 15;
          return "Has entrevistado al cliente. Te ha explicado los detalles y ha confirmado que está dispuesto a colaborar.";
        }
      },
      investigate: {
        cost: 120,
        run() {
          c.investigated = true;
          c.progress += 25;

          c.availableEvidence.forEach(e => {
            if (!c.evidence.some(old => old.id === e.id)) {
              c.evidence.push(e);
            }
          });

          return "Has investigado el caso y encontrado nuevas pruebas. Revisa la carpeta de evidencias.";
        }
      },
      witness: {
        cost: 90,
        run() {
          c.witnessQuestioned = true;
          c.progress += 15;
          return `Has hablado con ${c.witness.name}, ${c.witness.role}. Declaración: «${c.witness.statement}»`;
        }
      },
      prepare: {
        cost: 60,
        run() {
          if (!c.interviewed || !c.investigated || !c.witnessQuestioned) {
            return "Todavía no tienes suficiente información. Entrevista al cliente, investiga y habla con el testigo.";
          }

          c.prepared = true;
          c.progress = Math.min(95, c.progress + 20);
          return "Has preparado tu estrategia. Ya puedes acudir al juicio.";
        }
      }
    };

    const action = actions[data?.action];
    if (!action) return;

    if (room.minutes + action.cost > 1440) {
      socket.emit("errorMessage", "Se ha terminado el día. No tienes tiempo para realizar esta acción.");
      return;
    }

    const message = action.run();

    spendTime(room, action.cost);
    c.timeSpent += action.cost;

    addActivity(room, message);
    socket.emit("actionMessage", message);
    emitRoom(room);
  });

  socket.on("startTrial", caseId => {
    const room = getRoom(socket);
    if (!room) return;

    const c = findCase(room, caseId);
    if (!c || c.status !== "active") return;

    if (!c.prepared) {
      socket.emit("errorMessage", "Primero tienes que preparar el juicio.");
      return;
    }

    if (room.minutes + 180 > 1440) {
      socket.emit("errorMessage", "No queda tiempo suficiente para celebrar el juicio.");
      return;
    }

    spendTime(room, 180);
    c.timeSpent += 180;

    c.trial = {
      round: 0,
      score: 0,
      finished: false
    };

    c.status = "trial";
    addActivity(room, `Ha comenzado el juicio de ${c.title}.`);
    emitRoom(room);
  });

  socket.on("trialAnswer", data => {
    const room = getRoom(socket);
    if (!room) return;

    const c = findCase(room, data?.caseId);

    if (!c || c.status !== "trial" || !c.trial) return;
    if (c.trial.finished) return;

    const correct = data?.evidenceId === c.witness.correctEvidence;

    c.trial.finished = true;

    if (correct) {
      c.trial.score = 1;
      c.trial.message = "¡Correcto! La prueba contradice la declaración y demuestra que tu argumento tiene fundamento.";
      finishCase(room, c, true);
    } else {
      c.trial.score = 0;
      c.trial.message = "Esa prueba no demuestra la contradicción. El tribunal no ha aceptado tu argumento.";
      finishCase(room, c, false);
    }

    emitRoom(room);
  });

  socket.on("delegateCase", data => {
    const room = getRoom(socket);
    if (!room) return;

    const c = findCase(room, data?.caseId);
    if (!c || c.status !== "active") return;

    const lawyers = room.employees.filter(e => e.role === "Abogado");

    if (lawyers.length === 0) {
      socket.emit("errorMessage", "Necesitas contratar primero a un abogado.");
      return;
    }

    const lawyer = lawyers.find(e => !e.busy);

    if (!lawyer) {
      socket.emit("errorMessage", "Todos tus abogados están ocupados.");
      return;
    }

    lawyer.busy = true;
    c.status = "delegated";
    c.lawyerName = lawyer.name;
    c.delegatedDays = Math.max(1, Math.ceil(c.duration / 8));

    addActivity(room, `${lawyer.name} se ha encargado del expediente: ${c.title}.`);
    emitRoom(room);
  });

  socket.on("hireEmployee", role => {
    const room = getRoom(socket);
    if (!room) return;

    const costs = {
      "Abogado": 3500,
      "Asistente": 1200,
      "Recepcionista": 900,
      "Contable": 1500
    };

    const cost = costs[role];
    if (!cost) return;

    if (role === "Abogado" && room.company.wins < 2) {
      socket.emit("errorMessage", "Necesitas ganar al menos 2 casos para contratar a otro abogado.");
      return;
    }

    if (room.company.money < cost) {
      socket.emit("errorMessage", "No tienes suficiente dinero.");
      return;
    }

    room.company.money -= cost;

    const names = [
      "Clara Torres",
      "Mateo Ruiz",
      "Sofía Martín",
      "Hugo Navarro",
      "Irene Vega",
      "Lucas Gil"
    ];

    const employee = {
      id: id(),
      name: names[Math.floor(Math.random() * names.length)],
      role,
      busy: false,
      salary: Math.round(cost * 0.08)
    };

    room.employees.push(employee);

    addActivity(room, `Has contratado a ${employee.name} como ${role}.`);
    emitRoom(room);
  });

  socket.on("nextDay", () => {
    const room = getRoom(socket);
    if (!room) return;

    closeDay(room);
    emitRoom(room);
  });

  socket.on("disconnect", () => {
    const room = getRoom(socket);
    if (!room) return;

    room.players = room.players.filter(p => p.id !== socket.id);
    emitRoom(room);

    if (room.players.length === 0) {
      rooms.delete(room.id);
    }
  });
});

// Un segundo real equivale a un minuto de juego.
setInterval(() => {
  for (const room of rooms.values()) {
    room.minutes++;

    if (room.minutes >= 1440) {
      closeDay(room);
    }

    if (
      Date.now() - room.lastClientAt >= 60000 &&
      room.clients.length < 5
    ) {
      room.clients.push(makeClient());
      room.lastClientAt = Date.now();
      addActivity(room, "Ha llegado una nueva solicitud de cliente.");
    }

    if (room.minutes === 1) {
      const salaries = room.employees.reduce(
        (sum, employee) => sum + employee.salary,
        0
      );

      room.company.money -= salaries;

      if (salaries > 0) {
        addActivity(room, `Se han pagado ${salaries} créditos en salarios.`);
      }
    }

    emitRoom(room);
  }
}, 1000);

server.listen(PORT, () => {
  console.log(`LAW EMPIRE funcionando en el puerto ${PORT}`);
});
