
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

function roomData(room) {
  return {
    code: room.code,
    mode: room.mode,
    sharedMoney: room.sharedMoney,
    day: room.day,
    players: room.players.map(p => ({
      id: p.id,
      name: p.name,
      money: p.money,
      reputation: p.reputation
    }))
  };
}

function update(room) {
  io.to(room.code).emit("roomUpdate", roomData(room));
}

io.on("connection", socket => {

  socket.on("createRoom", data => {
    if (socket.data.roomCode) return;

    const code = makeCode();

    const player = {
      id: socket.id,
      name: String(data.name || "Abogado").slice(0, 16),
      money: 5000,
      reputation: 0
    };

    const room = {
      code,
      mode: data.mode === "shared" ? "shared" : "independent",
      sharedMoney: 5000,
      day: 1,
      players: [player]
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      room: roomData(room),
      host: true
    });

    update(room);
  });

  socket.on("joinRoom", data => {
    if (socket.data.roomCode) return;

    const code = String(data.code || "").toUpperCase().trim();
    const room = rooms.get(code);

    if (!room) {
      socket.emit("errorMessage", "No existe esa empresa.");
      return;
    }

    if (room.players.length >= 6) {
      socket.emit("errorMessage", "La empresa está llena.");
      return;
    }

    room.players.push({
      id: socket.id,
      name: String(data.name || "Abogado").slice(0, 16),
      money: 5000,
      reputation: 0
    });

    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      room: roomData(room),
      host: false
    });

    update(room);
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
      update(room);
    }
  });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("LAW EMPIRE funcionando en puerto " + PORT);
});
