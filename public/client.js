
const socket = io();

const menu = document.getElementById("menu");
const game = document.getElementById("game");
const errorText = document.getElementById("menuError");

const canvas = document.getElementById("office");
const ctx = canvas.getContext("2d");

let myId = null;
let roomData = null;
let playerName = "Abogado";

const keys = {};

document.getElementById("createBtn").onclick = () => {
  playerName = document.getElementById("playerName").value.trim()
    || "Abogado";

  socket.emit("createRoom", playerName);
};

document.getElementById("joinBtn").onclick = () => {
  playerName = document.getElementById("playerName").value.trim()
    || "Abogado";

  const code = document.getElementById("roomCode").value.trim();

  socket.emit("joinRoom", {
    name: playerName,
    code
  });
};

socket.on("joined", data => {
  roomData = data.room;

  myId = socket.id;

  menu.classList.add("hidden");
  game.classList.remove("hidden");

  document.getElementById("companyCode").textContent =
    roomData.code;

  updateInterface();
  drawOffice();
});

socket.on("roomUpdate", data => {
  roomData = data;
  updateInterface();
});

socket.on("errorMessage", message => {
  errorText.textContent = message;
});

function updateInterface() {
  if (!roomData) return;

  document.getElementById("money").textContent =
    roomData.money.toLocaleString("es-ES") + " €";

  document.getElementById("day").textContent =
    roomData.day;

  document.getElementById("employees").textContent =
    roomData.players.length;

  document.getElementById("playerList").textContent =
    roomData.players.map(p => p.name).join(", ");

  drawOffice();
}

// TECLADO

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (["w", "a", "s", "d", "arrowup",
       "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
    keys[key] = true;
  }
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

function move() {
  if (!roomData || !myId) return;

  const player = roomData.players.find(p => p.id === myId);
  if (!player) return;

  let dx = 0;
  let dy = 0;

  if (keys["w"] || keys["arrowup"]) dy--;
  if (keys["s"] || keys["arrowdown"]) dy++;
  if (keys["a"] || keys["arrowleft"]) dx--;
  if (keys["d"] || keys["arrowright"]) dx++;

  if (dx === 0 && dy === 0) return;

  const length = Math.hypot(dx, dy);

  dx /= length;
  dy /= length;

  const x = player.x + dx * 3;
  const y = player.y + dy * 3;

  socket.emit("movePlayer", { x, y });
}

setInterval(move, 35);

// DIBUJO DE LA OFICINA

function drawOffice() {
  if (!ctx) return;

  // Suelo
  ctx.fillStyle = "#d8d2c3";
  ctx.fillRect(0, 0, 900, 560);

  // Baldosas
  for (let x = 0; x < 900; x += 50) {
    for (let y = 0; y < 560; y += 50) {
      ctx.strokeStyle = "#c8c0af";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, 50, 50);
    }
  }

  // Paredes
  ctx.fillStyle = "#4a5360";
  ctx.fillRect(0, 0, 900, 25);
  ctx.fillRect(0, 0, 25, 560);
  ctx.fillRect(875, 0, 25, 560);
  ctx.fillRect(0, 535, 900, 25);

  // Ventanas
  ctx.fillStyle = "#82b5c7";
  ctx.fillRect(130, 25, 180, 12);
  ctx.fillRect(370, 25, 180, 12);
  ctx.fillRect(610, 25, 180, 12);

  // Recepción
  drawDesk(130, 115, 160, 65, "#80604b");
  drawText("RECEPCIÓN", 210, 105, "#555", 13);

  // Despachos
  drawDesk(410, 125, 125, 65, "#8d6a4e");
  drawDesk(655, 125, 125, 65, "#8d6a4e");

  drawText("DESPACHO 01", 472, 115, "#555", 11);
  drawText("DESPACHO 02", 717, 115, "#555", 11);

  // Mesas centrales
  drawDesk(280, 335, 145, 75, "#8d6a4e");
  drawDesk(520, 335, 145, 75, "#8d6a4e");

  drawText("ZONA DE TRABAJO", 455, 290, "#555", 14);

  // Ordenadores
  drawComputer(200, 125);
  drawComputer(470, 135);
  drawComputer(715, 135);
  drawComputer(335, 345);
  drawComputer(575, 345);

  // Plantas
  drawPlant(70, 70);
  drawPlant(820, 70);
  drawPlant(70, 470);
  drawPlant(820, 470);

  // Alfombra
  ctx.fillStyle = "#a9a18f";
  ctx.fillRect(365, 445, 170, 45);

  drawText("LAW EMPIRE", 450, 473, "#fff", 14);

  // Jugadores
  if (roomData) {
    roomData.players.forEach(player => {
      drawPlayer(player);
    });
  }
}

function drawDesk(x, y, w, h, color) {
  ctx.fillStyle = "#0002";
  ctx.fillRect(x + 5, y + 7, w, h);

  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = "#594431";
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#ffffff22";
  ctx.fillRect(x + 5, y + 5, w - 10, 7);
}

function drawComputer(x, y) {
  ctx.fillStyle = "#252e3a";
  ctx.fillRect(x - 15, y - 10, 30, 20);

  ctx.fillStyle = "#74b4d5";
  ctx.fillRect(x - 12, y - 7, 24, 13);

  ctx.fillStyle = "#333";
  ctx.fillRect(x - 3, y + 10, 6, 5);
}

function drawPlant(x, y) {
  ctx.fillStyle = "#9c6846";
  ctx.fillRect(x - 12, y + 12, 24, 18);

  ctx.fillStyle = "#387d54";
  ctx.beginPath();
  ctx.arc(x, y + 5, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#64a66d";
  ctx.beginPath();
  ctx.arc(x - 9, y - 3, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(player) {
  // Sombra
  ctx.fillStyle = "#0003";
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 13, 6, 0, 0,
    Math.PI * 2);
  ctx.fill();

  // Cuerpo
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
  ctx.fill();

  // Cabeza
  ctx.fillStyle = "#f0c49d";
  ctx.beginPath();
  ctx.arc(player.x, player.y - 5, 8, 0, Math.PI * 2);
  ctx.fill();

  // Nombre
  ctx.font = "bold 11px Arial";
  ctx.textAlign = "center";
  ctx.fillStyle = "#222";
  ctx.fillText(player.name, player.x, player.y - 24);

  if (player.id === myId) {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawText(text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px Arial`;
  ctx.textAlign = "center";
  ctx.fillText(text, x, y);
}

function animate() {
  if (roomData) drawOffice();
  requestAnimationFrame(animate);
}

animate();
