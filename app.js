const express = require('express');
const cors = require('cors');
const path = require('path');
const userController = require('./controllers/userController');
const conversationController = require('./controllers/conversationController');
const messageController = require('./controllers/messageController');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Routes utilisateur
app.post('/api/users', userController.register);
app.get('/api/users/:userId', userController.getUser);
app.get('/api/users', userController.getAllUsers);

// Routes conversation
app.post('/api/conversations', conversationController.createConversation);
app.get('/api/conversations', conversationController.getConversations);
app.get('/api/conversations/:convId/participants', conversationController.getConversationParticipants);

// Routes message
app.post('/api/messages', messageController.sendMessage);
app.get('/api/conversations/:convId/messages', messageController.getHistory);

module.exports = app;