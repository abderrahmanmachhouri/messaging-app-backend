const { v4: uuidv4 } = require('uuid');
const { createConversation, addParticipant, getUserConversations, getConversationParticipants } = require('../models/cassandraModels');

exports.createConversation = async (req, res) => {
  const { type, name, participants } = req.body; // participants = array of user IDs
  const creatorId = req.query.userId; // On passe l'userId en query ou body (simplifié)

  if (!type || !participants || !participants.length) {
    return res.status(400).json({ error: 'Invalid conversation data' });
  }

  const convId = uuidv4();
  await createConversation(convId, type, name || null, creatorId);

  // Ajouter tous les participants (y compris le créateur)
  const allParticipants = [...new Set([creatorId, ...participants])];
  for (const userId of allParticipants) {
    await addParticipant(convId, userId);
  }

  res.status(201).json({ convId });
};

exports.getConversations = async (req, res) => {
  const userId = req.query.userId;
  if (!userId) return res.status(400).json({ error: 'userId required' });

  const conversations = await getUserConversations(userId);
  res.json(conversations);
};

exports.getConversationParticipants = async (req, res) => {
  const { convId } = req.params;
  const participants = await getConversationParticipants(convId);
  res.json(participants);
};