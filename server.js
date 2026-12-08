
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = new Map();

function makeCode() {
  let code;

  do {
    code = Math.random().toString(36)
      .substring(2, 7).toUpperCase();
  } while (rooms.has(code));

  return code;
}

function getRoomData(room) {
  return {
    code: room.code,
    money: room.money,
    day: room.day,
    players: room.players.map(player => ({
      id: player.id,
      name: player.name,
      x: player.x,
      y: player.y,
      color: player.color
    }))
  };
}

function updateRoom(room) {
  io.to(room.code).emit("roomUpdate", getRoomData(room));
}

function createPlayer(socket, name) {
  return {
    id: socket.id,
    name: String(name || "Abogado").slice(0, 16),
    x: 450 + Math.random() * 40,
    y: 280 + Math.random() * 40,
    color: ["#4287f5", "#e7a43c", "#45b982",
            "#c16be8", "#ed6680", "#35b9c9"][
              Math.floor(Math.random() * 6)
            ]
  };
}

io.on("connection", socket => {

  socket.on("createRoom", name => {
    const code = makeCode();

    const room = {
      code,
      money: 5000,
      day: 1,
      players: [createPlayer(socket, name)]
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      room: getRoomData(room),
      host: true
    });

    updateRoom(room);
  });

  socket.on("joinRoom", ({ code, name }) => {
    code = String(code || "").toUpperCase().trim();

    const room = rooms.get(code);

    if (!room) {
      socket.emit("errorMessage", "Esa empresa no existe.");
      return;
    }

    if (room.players.length >= 6) {
      socket.emit("errorMessage", "La empresa está llena.");
      return;
    }

    if (socket.data.roomCode) return;

    room.players.push(createPlayer(socket, name));

    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      room: getRoomData(room),
      host: false
    });

    updateRoom(room);
  });

  socket.on("movePlayer", ({ x, y }) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);

    if (!room) return;

    const player = room.players.find(
      p => p.id === socket.id
    );

    if (!player) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    player.x = Math.max(35, Math.min(865, x));
    player.y = Math.max(35, Math.min(525, y));

    updateRoom(room);
  });

  socket.on("disconnect", () => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);

    if (!room) return;

    room.players = room.players.filter(
      p => p.id !== socket.id
    );

    if (room.players.length === 0) {
      rooms.delete(code);
    } else {
      updateRoom(room);
    }
  });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("LAW EMPIRE iniciado en puerto " + PORT);
});
