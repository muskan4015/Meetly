
import { Server } from "socket.io";

const connections = {};
const messages = {};
const timeOnline = {};

export const connectToSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      credentials: false,
    },
  });

  io.on("connection", (socket) => {
    console.log("Connected:", socket.id);

    socket.on("join-call", (path) => {
      if (typeof path !== "string" || !path.trim()) {
        socket.emit("call-error", "Invalid meeting code.");
        return;
      }

      path = path.trim();

      // Avoid duplicate joins and remove the socket from an old room.
      if (socket.data.meetingPath === path) return;

      if (socket.data.meetingPath) {
        const oldPath = socket.data.meetingPath;
        const oldUsers = connections[oldPath] || [];

        oldUsers.forEach((id) => {
          if (id !== socket.id) {
            io.to(id).emit("user-left", socket.id);
          }
        });

        connections[oldPath] = oldUsers.filter(
          (id) => id !== socket.id
        );

        if (connections[oldPath].length === 0) {
          delete connections[oldPath];
        }
      }

      if (!connections[path]) {
        connections[path] = [];
      }

      if (!connections[path].includes(socket.id)) {
        connections[path].push(socket.id);
      }

      socket.data.meetingPath = path;
      timeOnline[socket.id] = new Date();

      // Notify every participant with the current participant list.
      const clients = [...connections[path]];

      clients.forEach((id) => {
        io.to(id).emit("user-joined", socket.id, clients);
      });

      // Replay previously sent chat messages to the joining user.
      (messages[path] || []).forEach((item) => {
        io.to(socket.id).emit(
          "chat-message",
          item.data,
          item.sender,
          item["socket-id-sender"]
        );
      });

      console.log(`${socket.id} joined meeting ${path}`);
    });

    socket.on("signal", (toId, message) => {
      if (typeof toId !== "string" || !message) return;

      io.to(toId).emit("signal", socket.id, message);
    });

    socket.on("chat-message", (data, sender) => {
      const path = socket.data.meetingPath;

      if (!path || typeof data !== "string" || !data.trim()) {
        return;
      }

      if (!messages[path]) {
        messages[path] = [];
      }

      const chatMessage = {
        sender: sender || "Guest",
        data: data.trim(),
        "socket-id-sender": socket.id,
      };

      messages[path].push(chatMessage);

      // Keep the history in memory bounded.
      if (messages[path].length > 200) {
        messages[path].shift();
      }

      connections[path]?.forEach((id) => {
        io.to(id).emit(
          "chat-message",
          chatMessage.data,
          chatMessage.sender,
          chatMessage["socket-id-sender"]
        );
      });
    });

    socket.on("disconnect", () => {
      const path = socket.data.meetingPath;

      if (path && connections[path]) {
        connections[path].forEach((id) => {
          if (id !== socket.id) {
            io.to(id).emit("user-left", socket.id);
          }
        });

        connections[path] = connections[path].filter(
          (id) => id !== socket.id
        );

        if (connections[path].length === 0) {
          delete connections[path];
        }
      }

      const connectedAt = timeOnline[socket.id];

      if (connectedAt) {
        console.log(
          "Online duration (ms):",
          Date.now() - connectedAt.getTime()
        );
      }

      delete timeOnline[socket.id];
      console.log("Disconnected:", socket.id);
    });
  });

  return io;
};
