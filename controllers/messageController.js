const redis = require('../config/redis');
const cassandra = require('cassandra-driver');
const { saveMessage, getMessagesPaginated } = require('../models/cassandraModels');

exports.sendMessage = async (req, res) => {
  const { convId, content } = req.body;
  const senderId = req.query.userId;

  if (!convId || !content || !senderId) {
    return res.status(400).json({ error: 'Missing fields' });
  }
  try {
    const messageId = await saveMessage(convId, senderId, content);
    res.status(201).json({ messageId: messageId.toString() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send message' });
  }
};

exports.getHistory = async (req, res) => {
  const { convId } = req.params;
  const { before, limit } = req.query;
  const parsedLimit = parseInt(limit) || 50;
  const cacheKey = `messages:${convId}:${before || 'first'}:${parsedLimit}`;

  try {
    // Vérifier le cache Redis
    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json({ source: 'Redis (Cache)', messages: JSON.parse(cached) });
    }

    // FIX: conversion correcte du curseur "before" en TimeUuid
    let beforeMessageId = null;
    if (before) {
      try {
        beforeMessageId = cassandra.types.TimeUuid.fromString(before);
      } catch (e) {
        return res.status(400).json({ error: 'Invalid "before" cursor — must be a valid TimeUUID' });
      }
    }

    const messages = await getMessagesPaginated(convId, beforeMessageId, parsedLimit);

    // Mettre en cache 60 secondes
    await redis.setex(cacheKey, 60, JSON.stringify(messages));

    // Retourner le curseur pour la page suivante
    const nextCursor = messages.length === parsedLimit
      ? messages[messages.length - 1].message_id.toString()
      : null;

    res.json({ source: 'Cassandra', messages, nextCursor });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to retrieve messages' });
  }
};
