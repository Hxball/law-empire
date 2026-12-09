// PARTE 1 DE 3 — server.js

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
      {
        name: "Contrato firmado",
        description: "Documento con las condiciones del acuerdo."
      },
      {
        name: "Correo de entrega",
        description: "Mensaje que confirma la entrega del proyecto."
      },
      {
        name: "Factura pendiente",
        description: "Factura emitida y todavía sin pagar."
      }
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
      {
        name: "Carta de despido",
        description: "Documento entregado a la trabajadora."
      },
      {
        name: "Registro laboral",
        description: "Historial de horarios y jornadas."
      },
      {
        name: "Conversaciones internas",
        description: "Mensajes entre responsables."
      }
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
      {
        name: "Escritura de sociedad",
        description: "Documento original de constitución."
      },
      {
        name: "Acta de reunión",
        description: "Registro de una reunión entre los socios."
      },
      {
        name: "Registro de cambios",
        description: "Historial de modificaciones empresariales."
      }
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
      {
        name: "Registro de acceso",
        description: "Historial de entradas al almacén."
      },
      {
        name: "Autorización escrita",
        description: "Documento de permiso firmado."
      },
      {
        name: "Inventario",
        description: "Listado de material de la empresa."
      }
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
  const template = templates[
    Math.floor(Math.random() * templates.length)
  ];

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
    type: template.type,
    title: template.title,
    description: template.description,
    story: template.story,
    objective: template.objective,
    difficulty: template.difficulty,
    fee: template.fee,
    status: "waiting",
    dialogue: [
      template.story,
      "Necesito que alguien estudie mi situación y me ayude a resolverla."
    ],
    template
  };
}

function makeCompany(name) {
  return {
    name: name || "Nuevo Bufete",
    money: 5000,
    reputation: 0,
    day: 1,
    minutes: 0,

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

    clients: [
      makeClient(),
      makeClient()
    ],

    cases: [],

    log: [
      {
        day: 1,
        message: "Se ha inaugurado el bufete."
      }
    ],

    stats: {
      won: 0,
      lost: 0
    },

    officeLevel: 1,
    capacity: 3
  };
}

function getCompany(room, socketId) {
  if (room.mode === "shared") {
    return room.companies.shared;
  }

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
    for (const player of room.players) {
      if (room.companies[player.id]) {
        companies[player.id] = publicCompany(
          room.companies[player.id]
        );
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
  socket.emit("notice", {
    message,
    type
  });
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

function findCase(company, caseId) {
  return company.cases.find(c =>
    c.id === caseId && c.status === "active"
  );
}

// SISTEMA DE TIEMPO

function clockTick(room) {
  const companies = room.mode === "shared"
    ? [room.companies.shared]
    : Object.values(room.companies);

  for (const company of companies) {
    if (!company) continue;

    company.minutes++;

    if (company.minutes >= 24 * 60) {
      company.minutes = 0;
      company.day++;

      const salaries = company.staff.reduce(
        (sum, staff) => sum + (staff.salary || 0),
        0
      );

      company.money -= salaries;

      addLog(
        company,
        `Comienza el día ${company.day}. Nóminas pagadas: ${salaries} €.`
      );

      if (company.money < 0) {
        company.money = 0;
      }

      const waitingClients = company.clients.filter(
        client => client.status === "waiting"
      ).length;

      if (waitingClients < 5) {
        company.clients.push(makeClient());

        addLog(
          company,
          "Ha llegado un nuevo cliente a recepción."
        );
      }

      for (const c of company.cases) {
        if (
          c.status === "active" &&
          c.deadline < company.day
        ) {
          c.status = "expired";
          c.result = "El plazo del caso ha terminado.";

          addLog(
            company,
            `Ha vencido el plazo del expediente ${c.title}.`
          );
        }
      }
    }
  }

  updateRoom(room);
}
