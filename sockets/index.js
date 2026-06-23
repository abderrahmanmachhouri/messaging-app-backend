const { saveMessage, getConversationParticipants, setMessageStatus } = require('../models/cassandraModels');
const { refreshPresence, handleUserConnect, handleUserDisconnect } = require('../services/presenceService');
const { startTyping } = require('../services/typingService');
const { getOnlineUsersInConv, isUserOnline } = require('../models/redisModels');
const cassandra = require('cassandra-driver');
const redis = require('../config/redis');

module.exports = (io) => {
  io.use((socket, next) => {
    const userId = socket.handshake.auth.userId;
    if (!userId) return next(new Error('Missing userId'));
    socket.userId = userId;
    next();
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`User ${userId} connected`);

    socket.on('join_conversations', async (convIds) => {
      socket.data.convIds = convIds;
      for (const convId of convIds) {
        socket.join(convId);
      }
      await handleUserConnect(userId, convIds);

      // Notifier les autres participants que cet user est en ligne
      for (const convId of convIds) {
        socket.to(convId).emit('user_presence', { userId, online: true });
      }

      // Envoyer la liste des utilisateurs en ligne à TOUTE la room (y compris le nouveau)
      for (const convId of convIds) {
        const onlineUsers = await getOnlineUsersInConv(convId);
        io.to(convId).emit('online_users', { convId, onlineUsers });
      }
    });

    // Heartbeat — le client doit l'envoyer toutes les ~20s pour rester "en ligne"
    socket.on('presence_ping', async () => {
      await refreshPresence(userId);
    });

    // Envoi de message
    socket.on('send_message', async ({ convId, content }, callback) => {
      try {
        const messageId = await saveMessage(convId, userId, content);
        // Invalider le cache Redis pour cette conversation
        const keys = await redis.keys(`messages:${convId}:*`);
        if (keys.length > 0) await redis.del(...keys);
        const message = {
          messageId: messageId.toString(),
          convId,
          senderId: userId,
          content,
          sentAt: new Date().toISOString(),
        };
        io.to(convId).emit('new_message', message);
        if (callback) callback({ status: 'ok', messageId: messageId.toString() });
      } catch (err) {
        console.error(err);
        if (callback) callback({ error: 'Failed to send message' });
      }
    });

    // Accusé de réception
    socket.on('message_delivered', async ({ convId, messageId }) => {
      try {
        const msgUuid = typeof messageId === 'string' ? cassandra.types.TimeUuid.fromString(messageId) : messageId;
        await setMessageStatus(convId, msgUuid, userId, 'delivered');
        // Invalider le cache Redis pour cette conversation
        const keys = await redis.keys(`messages:${convId}:*`);
        if (keys.length > 0) await redis.del(...keys);
        // Envoyer à tous dans la room SAUF l'émetteur du delivered
        socket.to(convId).emit('message_status', { messageId, userId, status: 'delivered' });
      } catch (err) {
        console.error('Error in message_delivered:', err.message);
      }
    });

    // Marquer comme lu
    socket.on('mark_read', async ({ convId, messageId }) => {
      try {
        const msgUuid = typeof messageId === 'string' ? cassandra.types.TimeUuid.fromString(messageId) : messageId;
        await setMessageStatus(convId, msgUuid, userId, 'read');
        // Invalider le cache Redis pour cette conversation
        const keys = await redis.keys(`messages:${convId}:*`);
        if (keys.length > 0) await redis.del(...keys);
        socket.to(convId).emit('message_status', { messageId, userId, status: 'read' });
      } catch (err) {
        console.error('Error in mark_read:', err.message);
      }
    });

    // Indicateur d'écriture
    socket.on('typing_start', async ({ convId }) => {
      await startTyping(convId, userId);
      socket.to(convId).emit('user_typing', { convId, userId, typing: true });
    });

    socket.on('typing_stop', ({ convId }) => {
      socket.to(convId).emit('user_typing', { convId, userId, typing: false });
    });

    // FIX: déconnexion — nettoyer Redis correctement
    socket.on('disconnect', async () => {
      const convIds = socket.data.convIds || [];
      await handleUserDisconnect(userId, convIds);

      // Notifier tous les participants que l'user est parti
      for (const convId of convIds) {
        socket.to(convId).emit('user_presence', { userId, online: false });
        // Envoyer la liste mise à jour des utilisateurs en ligne
        const onlineUsers = await getOnlineUsersInConv(convId);
        io.to(convId).emit('online_users', { convId, onlineUsers });
      }
      console.log(`User ${userId} disconnected`);
    });
  });
};