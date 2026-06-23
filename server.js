require('dotenv').config();
const http = require('http');
const app = require('./app');
const createSocketServer = require('./config/socketio');
const socketHandler = require('./sockets');

const server = http.createServer(app);
const io = createSocketServer(server);
socketHandler(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});