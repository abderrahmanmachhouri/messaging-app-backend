const client = require('../config/cassandra');
const { generateTimeUUID } = require('../utils/uuid');
const cassandra = require('cassandra-driver');

// === Utilisateurs ===
const createUser = async (userId, username) => {
  const query = `INSERT INTO users (user_id, username, created_at) VALUES (?, ?, toTimestamp(now()))`;
  await client.execute(query, [userId, username], { prepare: true });
};

const getUser = async (userId) => {
  const query = `SELECT * FROM users WHERE user_id = ?`;
  const result = await client.execute(query, [userId], { prepare: true });
  return result.rows[0];
};

const getAllUsers = async () => {
  const query = `SELECT user_id, username FROM users`;
  const result = await client.execute(query);
  return result.rows;
};

// === Conversations ===
const createConversation = async (convId, type, name, createdBy) => {
  const query = `INSERT INTO conversations (conv_id, type, name, created_at, created_by) VALUES (?, ?, ?, toTimestamp(now()), ?)`;
  await client.execute(query, [convId, type, name, createdBy], { prepare: true });
};

const addParticipant = async (convId, userId) => {
  // Ajouter dans conversation_participants
  const q1 = `INSERT INTO conversation_participants (conv_id, user_id, joined_at, last_read_message_id) VALUES (?, ?, toTimestamp(now()), null)`;
  await client.execute(q1, [convId, userId], { prepare: true });

  // FIX: initialiser aussi user_conversations au moment de l'ajout du participant
  const q2 = `INSERT INTO user_conversations (user_id, conv_id, last_message_time) VALUES (?, ?, toTimestamp(now()))`;
  await client.execute(q2, [userId, convId], { prepare: true });
};

const getUserConversations = async (userId, limit = 20) => {
  const query = `SELECT conv_id, last_message_time FROM user_conversations WHERE user_id = ? LIMIT ?`;
  const result = await client.execute(query, [userId, limit], { prepare: true });
  // Tri côté application car Cassandra exige un clustering key pour ORDER BY
  return result.rows.sort((a, b) => new Date(b.last_message_time) - new Date(a.last_message_time));
};

const getConversationParticipants = async (convId) => {
  const query = `SELECT user_id FROM conversation_participants WHERE conv_id = ?`;
  const result = await client.execute(query, [convId], { prepare: true });
  return result.rows.map(row => row.user_id);
};

// === Messages ===
const saveMessage = async (convId, senderId, content) => {
  const messageId = generateTimeUUID();
  const now = new Date();

  // 1. Sauvegarder le message
  const q1 = `INSERT INTO messages (conv_id, message_id, sender_id, content, sent_at, status)
               VALUES (?, ?, ?, ?, ?, 'sent')`;
  await client.execute(q1, [convId, messageId, senderId, content, now], { prepare: true });

  // 2. FIX: mettre à jour last_message_time pour tous les participants
  const participants = await getConversationParticipants(convId);
  const updateQuery = `UPDATE user_conversations SET last_message_time = ? WHERE user_id = ? AND conv_id = ?`;
  for (const userId of participants) {
    await client.execute(updateQuery, [now, userId, convId], { prepare: true });
  }

  return messageId;
};

// FIX: pagination corrigée — beforeMessageId doit être un TimeUuid valide
const getMessagesPaginated = async (convId, beforeMessageId, limit = 50) => {
  let query, params;

  if (beforeMessageId) {
    // beforeMessageId est déjà un TimeUuid (converti dans le controller)
    query = `SELECT * FROM messages WHERE conv_id = ? AND message_id < ? ORDER BY message_id DESC LIMIT ?`;
    params = [convId, beforeMessageId, limit];
  } else {
    query = `SELECT * FROM messages WHERE conv_id = ? ORDER BY message_id DESC LIMIT ?`;
    params = [convId, limit];
  }

  const result = await client.execute(query, params, { prepare: true });
  return result.rows;
};

// === Statuts messages ===
const setMessageStatus = async (convId, messageId, userId, status) => {
  // Mettre à jour dans message_status (statut par participant)
  const query = `UPDATE message_status SET status = ?, updated_at = toTimestamp(now()) WHERE conv_id = ? AND message_id = ? AND user_id = ?`;
  await client.execute(query, [status, convId, messageId, userId], { prepare: true });

  // Mettre à jour aussi dans la table messages (statut global du message)
  const q2 = `UPDATE messages SET status = ? WHERE conv_id = ? AND message_id = ?`;
  await client.execute(q2, [status, convId, messageId], { prepare: true });
};

const getMessageStatus = async (convId, messageId) => {
  const query = `SELECT user_id, status FROM message_status WHERE conv_id = ? AND message_id = ?`;
  const result = await client.execute(query, [convId, messageId], { prepare: true });
  return result.rows;
};

module.exports = {
  createUser,
  getUser,
  getAllUsers,
  createConversation,
  addParticipant,
  getUserConversations,
  getConversationParticipants,
  saveMessage,
  getMessagesPaginated,
  setMessageStatus,
  getMessageStatus,
};