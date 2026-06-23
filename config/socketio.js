const { Server } = require('socket.io');

const createSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: '*' }  // À restreindre en production
  });
  return io;
};

module.exports = createSocketServer;