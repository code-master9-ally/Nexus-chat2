const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: { origin: "*", methods: ["GET", "POST"] }
});

// Store connected users
const users = new Map();
const messageHistory = [];
const MAX_HISTORY = 30;

// Serve the HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Socket.io connection
io.on('connection', (socket) => {
    console.log('New connection:', socket.id);
    
    socket.on('join', (data) => {
        const userId = data.userId || 'user-' + Math.random().toString(36).substr(2, 6);
        const name = data.name || 'Guest';
        
        users.set(socket.id, { userId, name });
        
        // Send message history to new user
        socket.emit('history', messageHistory);
        
        // Notify others
        socket.broadcast.emit('userJoined', { userId, name });
        
        // Update user count
        io.emit('userCount', users.size);
        
        console.log(`${name} joined. Total: ${users.size}`);
    });
    
    socket.on('message', (data) => {
        const user = users.get(socket.id);
        if (!user) return;
        
        const msgObj = {
            userId: user.userId,
            sender: user.name,
            text: data.text,
            timestamp: new Date().toISOString()
        };
        
        messageHistory.push(msgObj);
        if (messageHistory.length > MAX_HISTORY) {
            messageHistory.shift();
        }
        
        io.emit('message', msgObj);
    });
    
    socket.on('disconnect', () => {
        const user = users.get(socket.id);
        if (user) {
            socket.broadcast.emit('userLeft', { userId: user.userId, name: user.name });
            users.delete(socket.id);
            io.emit('userCount', users.size);
            console.log(`${user.name} left. Total: ${users.size}`);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Nexus Chat running on port ${PORT}`);
});