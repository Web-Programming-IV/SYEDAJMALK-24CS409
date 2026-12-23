const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const joinRequestRoutes = require('./routes/joinRequests');
const ideaRoutes = require('./routes/ideas');
const userRoutes = require('./routes/users');
const messageRoutes = require('./routes/messages');
const { verifyToken } = require('./middleware/auth');
const User = require('./models/User');
const Message = require('./models/Message');
const seedInitialData = require('./seed');

const app = express();
const server = http.createServer(app);

// Flutter Web and the Vite client use localhost during development. Native
// Flutter clients do not send an Origin header, so they remain supported.
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const isLocalDevelopmentOrigin = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

function corsOriginValidator(origin, callback) {
  if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)) {
    return callback(null, true);
  }
  return callback(new Error('Origin is not allowed by CORS.'));
}

app.use(cors({ origin: corsOriginValidator }));
app.use(express.json());

// Socket.IO setup (Experiment 7: Real-Time WebSockets)
const io = new Server(server, {
  cors: {
    origin: corsOriginValidator,
    methods: ['GET', 'POST'],
  },
});

// Authenticate Socket.IO connections using the existing JWT system
io.use(async (socket, next) => {
  try {
    const rawToken = socket.handshake.auth?.token || '';
    const token = String(rawToken).replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return next(new Error('Authentication required.'));
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) {
      return next(new Error('Invalid or expired token.'));
    }

    const user = await User.findById(decoded.userId).select('name role');
    if (!user) {
      return next(new Error('User not found.'));
    }

    socket.user = {
      id: user._id.toString(),
      name: user.name,
      role: user.role || 'Creative Member',
    };
    return next();
  } catch {
    return next(new Error('Invalid or expired token.'));
  }
});

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.user.name} (${socket.id})`);

  socket.on('send_message', async (payload, callback) => {
    try {
      const text = String(payload?.text || '').trim();
      if (!text) {
        if (typeof callback === 'function') {
          callback({ success: false, message: 'Message cannot be empty.' });
        }
        return;
      }

      if (text.length > 1000) {
        if (typeof callback === 'function') {
          callback({ success: false, message: 'Message must be 1000 characters or fewer.' });
        }
        return;
      }

      const savedMessage = await Message.create({
        sender: socket.user.id,
        senderName: socket.user.name,
        senderRole: socket.user.role,
        text,
      });

      const broadcastPayload = {
        _id: savedMessage._id.toString(),
        sender: savedMessage.sender.toString(),
        senderName: savedMessage.senderName,
        senderRole: savedMessage.senderRole,
        text: savedMessage.text,
        createdAt: savedMessage.createdAt,
      };

      io.emit('receive_message', broadcastPayload);

      if (typeof callback === 'function') {
        callback({ success: true, message: broadcastPayload });
      }
    } catch (error) {
      console.error('Socket send_message error:', error.message);
      if (typeof callback === 'function') {
        callback({ success: false, message: 'Failed to send message.' });
      }
    }
  });

  socket.on('disconnect', (reason) => {
    console.log(`Socket disconnected: ${socket.user.name} (${reason})`);
  });
});

// Home route
app.get('/', (req, res) => {
  res.send('Idea Development Platform API is running!');
});

// Test API route
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    message: 'MERN backend connected successfully!',
    dbConnected: mongoose.connection.readyState === 1,
    realtimeEnabled: true,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/join-requests', joinRequestRoutes);
app.use('/api/ideas', ideaRoutes);
app.use('/api/users', userRoutes);
app.use('/api/messages', messageRoutes);

app.use((err, req, res, next) => {
  if (err.message === 'Origin is not allowed by CORS.') {
    return res.status(403).json({ success: false, message: err.message });
  }
  console.error(err);
  return res.status(500).json({ success: false, message: 'Unexpected server error.' });
});

// MongoDB connection
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (process.env.MONGO_URI) {
      await mongoose.connect(process.env.MONGO_URI);
      console.log('MongoDB connected successfully!');
      await seedInitialData();
    } else {
      console.log('MongoDB URI not configured yet.');
    }

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
}

startServer();
