const { v4: uuidv4 } = require('uuid');
const { createUser, getUser, getAllUsers } = require('../models/cassandraModels');

exports.register = async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'Username required' });

  const userId = uuidv4();
  await createUser(userId, username);
  res.status(201).json({ userId, username });
};

exports.getUser = async (req, res) => {
  const { userId } = req.params;
  const user = await getUser(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ userId: user.user_id, username: user.username });
};

exports.getAllUsers = async (req, res) => {
  const users = await getAllUsers();
  res.json(users);
};