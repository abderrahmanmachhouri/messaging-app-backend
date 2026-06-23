const {
  setUserOnline,
  removeUserOnline,
  addUserToConvRoom,
  removeUserFromConvRoom,
} = require('../models/redisModels');

const handleUserConnect = async (userId, convIds) => {
  await setUserOnline(userId);
  for (const convId of convIds) {
    await addUserToConvRoom(convId, userId);
  }
};

const handleUserDisconnect = async (userId, convIds) => {
  await removeUserOnline(userId);
  for (const convId of convIds) {
    await removeUserFromConvRoom(convId, userId);
  }
};

const refreshPresence = async (userId) => {
  await setUserOnline(userId);
};

module.exports = {
  handleUserConnect,
  handleUserDisconnect,
  refreshPresence,
};