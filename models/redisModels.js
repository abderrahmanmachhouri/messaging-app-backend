const redis = require('../config/redis');

// === Présence ===
const setUserOnline = async (userId, ttl = 30) => {
  await redis.setex(`presence:${userId}`, ttl, 'online');
};

const isUserOnline = async (userId) => {
  const val = await redis.get(`presence:${userId}`);
  return val !== null;
};

const removeUserOnline = async (userId) => {
  await redis.del(`presence:${userId}`);
};

// === Indicateur d'écriture ===
const setTyping = async (convId, userId, ttl = 5) => {
  await redis.setex(`typing:${convId}:${userId}`, ttl, '1');
};

const isTyping = async (convId, userId) => {
  const val = await redis.get(`typing:${convId}:${userId}`);
  return val !== null;
};

// === Utilisateurs connectés par conversation ===
const addUserToConvRoom = async (convId, userId) => {
  await redis.sadd(`conv:${convId}:online`, userId);
};

const removeUserFromConvRoom = async (convId, userId) => {
  await redis.srem(`conv:${convId}:online`, userId);
};

const getOnlineUsersInConv = async (convId) => {
  const members = await redis.smembers(`conv:${convId}:online`);
  return members;
};

module.exports = {
  setUserOnline,
  isUserOnline,
  removeUserOnline,
  setTyping,
  isTyping,
  addUserToConvRoom,
  removeUserFromConvRoom,
  getOnlineUsersInConv,
};