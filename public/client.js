
const socket = io();

const $ = id => document.getElementById(id);

let roomData = null;
let myId = null;
let currentDialog = [];
let dialogIndex = 0;

const canvas = $("cityMap");
const ctx = canvas.getContext("2d");

const buildings = [
  { id: "firm", name: "BUFETE", icon: "⚖",
    x: 115, y: 120, w: 175, h: 115, color: "#b78b54" },
  { id: "court", name: "JUZGADOS", icon: "🏛",
    x: 405, y: 80, w: 190, h: 125, color: "#b9a17c" },
  { id: "police", name: "COMISARÍA", icon: "🚔",
    x: 720, y: 120, w: 160, h: 115, color: "#6886a6" },
  { id: "bank", name: "BANCO", icon: "🏦",
    x: 115, y: 405, w: 175, h: 115, color: "#a7a27b" },
  { id: "library", name: "BIBLIOTECA", icon: "📚",
    x: 405, y: 405, w: 190, h: 115, color: "#77977d" },
  { id: "business", name: "DISTRITO EMPRESARIAL", icon: "🏢",
    x: 720, y: 405, w: 160, h: 115, color: "#9a7da6" }
];

function createRoom(mode) {
  const name = $("playerName").value.trim() || "Abogado";

  socket.emit("createRoom", { name, mode });
}

$("sharedBtn").onclick = () => createRoom("shared");
$("independentBtn").onclick = () => createRoom("independent");

$("joinBtn").onclick = () => {
  socket.emit("joinRoom", {
    name: $("playerName").value.trim() || "Abogado",
    code: $("roomCode").value
  });
};

socket.on("joined", data => {
  roomData = data.room;
  myId = socket.id;

  $("menu").classList.add("hidden");
  $("game").classList.remove("hidden");

  $("companyCode").textContent = roomData.code;
  $("companyMode").textContent =
    roomData.mode === "shared" ? "Compartida" : "Independiente";

  updateInterface();
  drawCity();
});

socket.on("roomUpdate", data => {
  roomData = data;
  updateInterface();
});

socket.on("errorMessage", message => {
  $("menuError").textContent = message;
});

function updateInterface() {
  if (!roomData) return;

  const me = roomData.players.find(p => p.id === myId);
  if (!me) return;

  const money = roomData.mode === "shared"
    ? roomData.sharedMoney
    : me.money;

  $("money").textContent =
    money.toLocaleString("es-ES") + " €";

  $("reputation").textContent = me.reputation;
  $("day").textContent = roomData.day;
  $("employees").textContent = roomData.players.length;

  $("playerList").innerHTML = "";

  roomData.players.forEach(p => {
    const line = document.createElement("div");
    line.textContent = "● " + p.name;
    line.style.color = p.id === myId ? "#e8c47e" : "#cbd5e1";
    $("playerList").appendChild(line);
  });
}

// NAVEGACIÓN

function showScreen(screenId) {
  [
    "cityScreen", "locationScreen", "dialogScreen",
    "officeScreen", "casesScreen", "staffScreen"
  ].forEach(id => $(id).classList.add("hidden"));

  $(screenId).classList.remove("hidden");
}

function setActive(buttonId) {
  document.querySelectorAll(".nav-button").forEach(b =>
    b.classList.remove("active")
  );
  $(buttonId).classList.add("active");
}

$("mapBtn").onclick = () => {
  showScreen("cityScreen");
  setActive("mapBtn");
};

$("officeBtn").onclick = () => {
  showScreen("officeScreen");
  setActive("officeBtn");
};

$("casesBtn").onclick = () => {
  showScreen("casesScreen");
  setActive("casesBtn");
};

$("staffBtn").onclick = () => {
  showScreen("staffScreen");
  setActive("staffBtn");
};

$("backBtn").onclick = () => {
  showScreen("cityScreen");
  setActive("mapBtn");
};

// MAPA PIXEL ART

function pixelText(text, x, y, size = 15) {
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#182331";
  ctx.fillText(text, x, y);
}

function drawCity() {
  ctx.fillStyle = "#668b65";
  ctx.fillRect(0, 0, 1000, 650);

  // Calles
  ctx.fillStyle = "#555d66";
  ctx.fillRect(0, 265, 1000, 95);
  ctx.fillRect(325, 0, 90, 650);
  ctx.fillRect(635, 0, 90, 650);

  // Aceras
  ctx.fillStyle = "#a9a99b";
  ctx.fillRect(0, 255, 1000, 10);
  ctx.fillRect(0, 360, 1000, 10);
  ctx.fillRect(315, 0, 10, 650);
  ctx.fillRect(415, 0, 10, 650);
  ctx.fillRect(625, 0, 10, 650);
  ctx.fillRect(725, 0, 10, 650);

  // Marcas de carretera
  ctx.fillStyle = "#e7d89e";
  for (let x = 20; x < 980; x += 65) {
    ctx.fillRect(x, 309, 35, 5);
  }
  for (let y = 15; y < 630; y += 65) {
    ctx.fillRect(357, y, 5, 35);
    ctx.fillRect(667, y, 5, 35);
  }

  // Parques
  drawPark(40, 35);
  drawPark(850, 35);
  drawPark(40, 560);
  drawPark(850, 560);

  // Edificios
  buildings.forEach(b => {
    ctx.fillStyle = "#0005";
    ctx.fillRect(b.x + 7, b.y + 8, b.w, b.h);

    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);

    ctx.fillStyle = "#e2d2b2";
    ctx.fillRect(b.x, b.y, b.w, 12);

    ctx.strokeStyle = "#263342";
    ctx.lineWidth = 5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);

    // Ventanas
    ctx.fillStyle = "#9bc5ce";
    for (let x = b.x + 18; x < b.x + b.w - 15; x += 32) {
      ctx.fillRect(x, b.y + 25, 16, 20);
      ctx.fillRect(x, b.y + 57, 16, 20);
    }

    ctx.fillStyle = "#554335";
    ctx.fillRect(b.x + b.w / 2 - 13, b.y + b.h - 34, 26, 34);

    pixelText(b.name, b.x + b.w / 2, b.y + b.h + 20, 13);
  });

  // Árboles decorativos
  for (let i = 0; i < 13; i++) {
    drawTree(35 + i * 75, 235);
    drawTree(35 + i * 75, 390);
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "left";
  ctx.fillText("CIUDAD DE JUSTICIA", 25, 30);
}

function drawPark(x, y) {
  ctx.fillStyle = "#4d774d";
  ctx.fillRect(x, y, 95, 85);

  drawTree(x + 25, y + 25);
  drawTree(x + 70, y + 60);
}

function drawTree(x, y) {
  ctx.fillStyle = "#654b38";
  ctx.fillRect(x - 4, y, 9, 15);

  ctx.fillStyle = "#28623d";
  ctx.fillRect(x - 13, y - 12, 27, 24);

  ctx.fillStyle = "#4d9957";
  ctx.fillRect(x - 8, y - 17, 16, 12);
}

// DETECTAR EDIFICIOS

canvas.addEventListener("click", event => {
  const rect = canvas.getBoundingClientRect();

  const x = (event.clientX - rect.left) *
    canvas.width / rect.width;

  const y = (event.clientY - rect.top) *
    canvas.height / rect.height;

  const building = buildings.find(b =>
    x >= b.x && x <= b.x + b.w &&
    y >= b.y && y <= b.y + b.h
  );

  if (building) openLocation(building.id);
});

// UBICACIONES

const locations = {
  firm: {
    title: "Tu bufete",
    icon: "⚖",
    description: "Aquí construirás tu empresa jurídica.",
    actions: [
      ["Hablar con el recepcionista", "reception"],
      ["Consultar clientes", "clients"],
      ["Ver administración", "management"]
    ]
  },
  court: {
    title: "Palacio de Justicia",
    icon: "🏛",
    description: "Aquí se celebran los juicios de la ciudad.",
    actions: [
      ["Consultar agenda judicial", "court"],
      ["Próximamente: entrar a un juicio", "locked"]
    ]
  },
  police: {
    title: "Comisaría",
    icon: "🚔",
    description: "Un lugar para obtener información sobre investigaciones.",
    actions: [
      ["Hablar con el inspector", "police"]
    ]
  },
  bank: {
    title: "Banco Central",
    icon: "🏦",
    description: "Consulta las finanzas de tu empresa.",
    actions: [
      ["Consultar cuenta bancaria", "bank"]
    ]
  },
  library: {
    title: "Biblioteca Jurídica",
    icon: "📚",
    description: "Consulta documentación y legislación.",
    actions: [
      ["Consultar archivos", "library"]
    ]
  },
  business: {
    title: "Distrito Empresarial",
    icon: "🏢",
    description: "Empresas importantes buscan representación legal.",
    actions: [
      ["Hablar con el empresario", "business"]
    ]
  }
};

function openLocation(id) {
  const location = locations[id];

  $("locationIcon").textContent = location.icon;
  $("locationTitle").textContent = location.title;
  $("locationDescription").textContent = location.description;

  const actions = $("locationActions");
  actions.innerHTML = "";

  location.actions.forEach(([label, action]) => {
    const button = document.createElement("button");
    button.className = "action-button";
    button.textContent = label;
    button.onclick = () => handleAction(action);
    actions.appendChild(button);
  });

  showScreen("locationScreen");
}

function handleAction(action) {
  if (action === "locked") return;

  if (action === "clients" || action === "management") {
    showScreen(action === "clients" ? "casesScreen" : "officeScreen");
    return;
  }

  if (action === "bank") {
    startDialog("bank");
    return;
  }

  startDialog(action);
}

// DIÁLOGOS

const dialogues = {
  reception: [
    ["👨‍💼", "MARTÍN", "¡Buenos días, abogado! Tenemos un nuevo cliente esperando."],
    ["👨‍💼", "MARTÍN", "Se llama Daniel Torres. Quiere contratar nuestros servicios."],
    ["👨‍💼", "MARTÍN", "¿Desea que prepare una reunión con él?"]
  ],

  clients: [
    ["👨‍💼", "MARTÍN", "Todavía no tenemos clientes registrados."],
    ["👨‍💼", "MARTÍN", "Pronto podremos aceptar nuevos casos."]
  ],

  court: [
    ["👩‍⚖️", "FUNCIONARIA", "Bienvenido al Palacio de Justicia."],
    ["👩‍⚖️", "FUNCIONARIA", "Aquí se tramitan los expedientes y se celebran los juicios."]
  ],

  police: [
    ["🕵️", "INSPECTOR", "Buenos días. ¿En qué puedo ayudarle?"],
    ["🕵️", "INSPECTOR", "Si representa a un cliente, necesitará solicitar acceso a la información correspondiente."]
  ],

  bank: [
    ["👨‍💼", "DIRECTOR DEL BANCO", "Bienvenido a nuestro banco."],
    ["👨‍💼", "DIRECTOR DEL BANCO", "Su empresa dispone de una cuenta inicial de 5.000 euros."]
  ],

  library: [
    ["📚", "BIBLIOTECARIA", "Bienvenido a la Biblioteca Jurídica."],
    ["📚", "BIBLIOTECARIA", "Disponemos de una amplia colección de leyes y documentos."]
  ],

  business: [
    ["🤵", "EMPRESARIO", "Me han hablado de su nuevo bufete."],
    ["🤵", "EMPRESARIO", "Quizá algún día podamos trabajar juntos."]
  ]
};

function startDialog(type) {
  currentDialog = dialogues[type] || [];
  dialogIndex = 0;

  showScreen("dialogScreen");
  showDialogLine();
}

function showDialogLine() {
  const line = currentDialog[dialogIndex];

  if (!line) {
    showScreen("cityScreen");
    return;
  }

  $("characterPortrait").textContent = line[0];
  $("characterName").textContent = line[1];
  $("dialogText").textContent = line[2];

  $("nextDialogBtn").textContent =
    dialogIndex === currentDialog.length - 1
      ? "FINALIZAR"
      : "CONTINUAR →";
}

$("nextDialogBtn").onclick = () => {
  dialogIndex++;
  showDialogLine();
};

