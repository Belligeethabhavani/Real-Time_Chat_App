// Connect to socket.io server
const socket = io();

// ---- Get room name from URL path ----
const pathParts = window.location.pathname.split("/room/");
const roomName = decodeURIComponent(pathParts[1] || "").trim();

// ---- Get username from query string ----
const params = new URLSearchParams(window.location.search);
let username = params.get("username");
if (!username) {
  username = "Guest-" + Math.floor(Math.random() * 10000);
}

// Elements
const roomNameEl = document.getElementById("room-name");
const messagesEl = document.getElementById("messages");
const formEl = document.getElementById("message-form");
const inputEl = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const limitBar = document.getElementById("limit-bar");
const limitModal = document.getElementById("limit-modal");
const buyCreditsBtn = document.getElementById("buy-credits-btn");

roomNameEl.textContent = roomName || "Room";

let messageCount = 0;
let locked = false;

// Bonus: store personal count in localStorage
const localKey = `msgCount:${roomName}:${username}`;

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit"
  });
}

// Render single message
function addMessageToDOM(message) {
  const isSelf = message.username === username;

  const row = document.createElement("div");
  row.classList.add("message-row");
  if (isSelf) row.classList.add("self");

  const avatar = document.createElement("div");
  avatar.classList.add("avatar");
  avatar.textContent = message.username.charAt(0).toUpperCase();

  const bubble = document.createElement("div");
  bubble.classList.add("message-bubble");

  const nameEl = document.createElement("div");
  nameEl.classList.add("message-username");
  nameEl.textContent = message.username;

  const textEl = document.createElement("div");
  textEl.classList.add("message-text");
  textEl.textContent = message.text;

  const timeEl = document.createElement("div");
  timeEl.classList.add("message-time");
  timeEl.textContent = `Today, ${formatTime(message.timestamp)}`;

  bubble.appendChild(nameEl);
  bubble.appendChild(textEl);
  bubble.appendChild(timeEl);

  row.appendChild(avatar);
  row.appendChild(bubble);

  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// Update progress bar based on count (50 msgs → 10 blocks)
function updateProgressBar(count) {
  messageCount = count;
  localStorage.setItem(localKey, String(count));

  const blocks = limitBar.querySelectorAll(".limit-block");
  const blocksToFill = Math.min(10, Math.ceil(count / 5)); // 5 msgs per block

  blocks.forEach((block, index) => {
    block.classList.remove("active-low", "active-high");
    if (index < blocksToFill) {
      if (count < 35) {
        block.classList.add("active-low"); // teal (early)
      } else {
        block.classList.add("active-high"); // reddish (near limit)
      }
    }
  });
}

function lockChat() {
  locked = true;
  inputEl.disabled = true;
  sendBtn.disabled = true;
  limitModal.classList.remove("hidden");
}

// Buy Credits button
buyCreditsBtn.addEventListener("click", () => {
  console.log("Buy Credits clicked");
  alert("Demo only: Payment integration not implemented.");
});

// ---- Socket communication ----

// Tell server which room/user we are
socket.emit("joinRoom", { room: roomName, username });

// Receive history
socket.on("previousMessages", ({ messages, count }) => {
  messages.forEach(addMessageToDOM);
  updateProgressBar(count);

  if (count >= 50) {
    lockChat();
  } else {
    // Bonus: use local count so refresh doesn't reset immediately
    const localCount = Number(localStorage.getItem(localKey) || 0);
    if (localCount > count) {
      updateProgressBar(localCount);
      if (localCount >= 50) lockChat();
    }
  }
});

// New message broadcast
socket.on("newMessage", ({ message, count }) => {
  addMessageToDOM(message);
  updateProgressBar(count);
  if (count >= 50) lockChat();
});

// Just count updates (not strictly needed but nice)
socket.on("messageCount", (count) => {
  updateProgressBar(count);
});

// Server tells us limit hit
socket.on("limitReached", () => {
  lockChat();
});

// Sending a message
formEl.addEventListener("submit", (e) => {
  e.preventDefault();
  if (locked) return;

  const text = inputEl.value.trim();
  if (!text) return;

  socket.emit("sendMessage", { room: roomName, username, text });
  inputEl.value = "";
});
