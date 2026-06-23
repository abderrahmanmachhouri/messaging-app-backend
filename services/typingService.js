const { setTyping } = require('../models/redisModels');

const startTyping = async (convId, userId) => {
  await setTyping(convId, userId);
};

module.exports = { startTyping };