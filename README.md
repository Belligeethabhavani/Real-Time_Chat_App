✨ Real-Time Chat Application

This project is a real-time chat application built using Node.js, Express, Socket.IO, and Redis.
It supports URL-based chat rooms and includes a Redis-enforced 50-message limit for each room.

📦 Setup Instructions
1️⃣ Clone the repository
git clone https://github.com/<your-username>/Real-Time_Chat_App.git
cd Real-Time_Chat_App

2️⃣ Install dependencies
npm install

3️⃣ Configure Redis

Use either:

A local Redis server
or

A Redis Cloud (free tier) instance

Create a .env file in the project root:

REDIS_URL=<your_redis_connection_url>
PORT=3000

4️⃣ Run the server
npm start


Then open the app:

http://localhost:3000

  How Sockets Are Implemented

The application uses Socket.IO for real-time communication.

🔹 When a user joins a room

The frontend extracts:

The room name from the URL

The username from query parameters

Then it sends:

socket.emit("joinRoom", { room, username });

🔹 On the server

The socket is added to the room:

socket.join(room);


Previous messages are loaded from Redis and sent to the user.

Any new messages are broadcast to everyone in the same room:

io.to(room).emit("newMessage", message);

🔹 When sending a message

The client emits:

socket.emit("sendMessage", { room, username, text });


The server:

Validates the message

Stores it in Redis

Broadcasts it to all users

🔒 How the 50-Message Limit Is Enforced

Each room stores its messages in Redis as:

room:<roomName>:messages


Before accepting a new message, the server checks:

const count = await redisClient.lLen(key);

If message count ≥ 50

The server sends:

socket.emit("limitReached");
io.to(room).emit("limitReached");


The frontend then:

Disables the input box

Shows a full-screen modal (“Buy Credits”)

Prevents the user from sending further messages

If message count < 50

The message is stored:

redisClient.rPush(key, JSON.stringify(message));


Then broadcast normally.
