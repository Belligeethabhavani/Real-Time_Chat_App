const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const redis = require("redis");
require("dotenv").config();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ---- Config ----
const PORT = process.env.PORT || 3000;
const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";

// ---- Redis client ----
const redisClient = redis.createClient({ url: REDIS_URL });

redisClient.on("error", (err) => {
  console.error("Redis error:", err);
});

const ROOM_MESSAGES_KEY = (room) => `room:${room}:messages`;

// ---- Static files ----
app.use(express.static(path.join(__dirname, "public")));

// Join page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Chat page (room)
app.get("/room/:roomName", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "chat.html"));
});

// ---- Socket.IO logic ----
io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  // Client tells us which room to join and username
  socket.on("joinRoom", async ({ room, username }) => {
    if (!room) return;

    socket.join(room);
    socket.data.username = username;
    socket.data.room = room;

    const key = ROOM_MESSAGES_KEY(room);

    // Fetch previous messages from Redis
    let storedMessages = await redisClient.lRange(key, 0, -1);
    const messages = storedMessages.map((m) => JSON.parse(m));
    const count = messages.length;

    // Send history to this socket only
    socket.emit("previousMessages", { messages, count });

    // Broadcast current count to everyone in room
    io.to(room).emit("messageCount", count);

    // If already at limit, immediately lock UI
    if (count >= 50) {
      io.to(room).emit("limitReached");
    }

    console.log(`Socket ${socket.id} joined room "${room}" as "${username}"`);
  });

  // Handle message sending
  socket.on("sendMessage", async ({ room, username, text }) => {
    if (!room || !text || !text.trim()) return;

    const key = ROOM_MESSAGES_KEY(room);

    // current message count
    const currentCount = await redisClient.lLen(key);

    // 50-message limit
    if (currentCount >= 50) {
      socket.emit("limitReached");
      return;
    }

    const message = {
      username,
      text: text.trim(),
      timestamp: new Date().toISOString()
    };

    // Save to Redis (list)
    await redisClient.rPush(key, JSON.stringify(message));
    const newCount = currentCount + 1;

    // Broadcast to everyone in room
    io.to(room).emit("newMessage", { message, count: newCount });
    io.to(room).emit("messageCount", newCount);

    // If we just hit 50, lock everyone
    if (newCount >= 50) {
      io.to(room).emit("limitReached");
    }
  });

  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

// ---- Start server only after Redis connects ----
(async () => {
  try {
    await redisClient.connect();
    server.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Could not start server:", err);
  }
})();
