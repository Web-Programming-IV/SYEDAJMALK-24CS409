# EXPERIMENT 07

## Title
Real-Time Web Application using WebSockets

## Aim
To develop a real-time messaging feature inside **IdeaSpace** using WebSockets (Socket.IO) with MongoDB persistence so connected clients exchange messages instantly without refreshing.

## Algorithm
1. Create the `Message` Mongoose schema in `server/models/Message.js` and history endpoint `GET /api/messages` in `server/routes/messages.js`.
2. Wrap Express in Node's `http.createServer(app)` in `server/server.js` and attach Socket.IO with CORS.
3. Authenticate each socket connection with `verifyToken()` using the JWT passed in `socket.handshake.auth.token`.
4. Handle `connection`, `send_message` (save to MongoDB and broadcast `receive_message` via `io.emit`), and `disconnect` events.
5. Connect the React frontend in `client/src/components/RealTimeChat.jsx` using `socket.io-client`.
6. Display live connection status, sender name, timestamp, message history, input box, and error handling.

## Software Required
- Node.js & Express.js
- Socket.IO & Socket.IO Client
- MongoDB & Mongoose
- jsonwebtoken
- React 19 & Vite

## Program
**File: `server/models/Message.js`**

```javascript
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  senderName: {
    type: String,
    required: true,
    trim: true,
  },
  senderRole: {
    type: String,
    default: 'Creative Member',
    trim: true,
  },
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Message', messageSchema);

```

**File: `server/routes/messages.js`**

```javascript
const express = require('express');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/messages - Retrieve recent chat messages from MongoDB
router.get('/', requireAuth, async (req, res) => {
  try {
    const messages = await Message.find()
      .sort({ createdAt: 1 })
      .limit(100)
      .select('sender senderName senderRole text createdAt');

    return res.json({ success: true, messages });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

```

**File: `server/middleware/auth.js`**

```javascript
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return secret;
}

function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = (req.headers.authorization || '').trim();
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match
      ? match[1].trim().replace(/^["']|["']$/g, '')
      : null;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }

    const user = await User.findById(decoded.userId).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }

    req.user = user;
    next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Token expired. Please sign in again.'
        : 'Invalid or expired token.';
    return res.status(401).json({ success: false, message });
  }
}

module.exports = {
  signToken,
  verifyToken,
  hashPassword,
  verifyPassword,
  requireAuth,
};

```

**File: `server/server.js`**

```javascript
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

```

**File: `client/src/api.js`**

```javascript
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = API_BASE.replace(/\/api\/?$/, '');

async function request(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong.');
  }

  return data;
}

export const api = {
  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: (token) => request('/auth/me', {}, token),

  getProjects: (token) => request('/projects', {}, token),

  createProject: (payload, token) =>
    request(
      '/projects',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateProject: (id, payload, token) =>
    request(
      `/projects/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  getProjectById: (id, token) => request(`/projects/${id}`, {}, token),

  submitJoinRequest: (payload, token) =>
    request(
      '/join-requests',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  getSentJoinRequests: (token) => request('/join-requests/sent', {}, token),

  getReceivedJoinRequests: (token) =>
    request('/join-requests/received', {}, token),

  acceptJoinRequest: (id, token) =>
    request(`/join-requests/${id}/accept`, { method: 'PUT' }, token),

  rejectJoinRequest: (id, token) =>
    request(`/join-requests/${id}/reject`, { method: 'PUT' }, token),

  cancelJoinRequest: (id, token) =>
    request(`/join-requests/${id}`, { method: 'DELETE' }, token),

  getIdeas: (token) => request('/ideas', {}, token),

  createIdea: (payload, token) =>
    request(
      '/ideas',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateIdea: (id, payload, token) =>
    request(
      `/ideas/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  voteIdea: (id, token) =>
    request(`/ideas/${id}/vote`, { method: 'PUT' }, token),

  getCollaborators: (token) => request('/users', {}, token),

  getMessages: (token) => request('/messages', {}, token),
};

```

**File: `client/src/components/RealTimeChat.jsx`**

```jsx
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, SOCKET_URL } from '../api';

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function RealTimeChat({ token, currentUser }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('connecting'); // connecting | connected | disconnected
  const [error, setError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setLoadingHistory(true);
      try {
        const res = await api.getMessages(token);
        if (active) {
          setMessages(res.messages || []);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load previous messages.');
        }
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    loadHistory();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (!active) return;
      setStatus('connected');
      setError('');
    });

    socket.on('disconnect', () => {
      if (!active) return;
      setStatus('disconnected');
    });

    socket.on('connect_error', (err) => {
      if (!active) return;
      setStatus('disconnected');
      setError(err.message || 'Unable to connect to real-time chat server.');
    });

    socket.on('receive_message', (incoming) => {
      if (!active || !incoming) return;
      setMessages((prev) => {
        if (incoming._id && prev.some((m) => m._id === incoming._id)) {
          return prev;
        }
        return [...prev, incoming];
      });
    });

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const socket = socketRef.current;
    if (!socket || !socket.connected) {
      setError('Chat is disconnected. Please wait to reconnect.');
      return;
    }

    setSending(true);
    setError('');
    socket.emit('send_message', { text }, (ack) => {
      setSending(false);
      if (ack?.success) {
        setDraft('');
      } else {
        setError(ack?.message || 'Failed to send message.');
      }
    });
  }

  const statusLabel =
    status === 'connected'
      ? 'Connected'
      : status === 'connecting'
      ? 'Connecting...'
      : 'Disconnected';

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <div>
          <h2>IdeaSpace Live Chat</h2>
          <p>Messages sync instantly across all connected browsers via Socket.IO.</p>
        </div>
        <span className={`chat-status chat-status-${status}`}>
          <span className="chat-status-dot" aria-hidden="true" />
          {statusLabel}
        </span>
      </div>

      {error && <div className="chat-error" role="alert">{error}</div>}

      <div className="chat-messages" aria-live="polite">
        {loadingHistory ? (
          <p className="chat-empty">Loading chat history from MongoDB...</p>
        ) : messages.length === 0 ? (
          <p className="chat-empty">
            No messages yet. Say hello to start a real-time conversation!
          </p>
        ) : (
          messages.map((msg) => {
            const isOwn =
              msg.sender === currentUser.id ||
              msg.sender?._id === currentUser.id;
            const initials = (msg.senderName || 'U')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0].toUpperCase())
              .join('');

            return (
              <article
                className={`chat-bubble-row ${isOwn ? 'own' : ''}`}
                key={msg._id || `${msg.sender}-${msg.createdAt}`}
              >
                {!isOwn && <div className="avatar chat-avatar">{initials}</div>}
                <div className="chat-bubble">
                  <div className="chat-bubble-meta">
                    <strong>{isOwn ? 'You' : msg.senderName}</strong>
                    <small>{formatTimestamp(msg.createdAt)}</small>
                  </div>
                  <p>{msg.text}</p>
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={handleSend}>
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type a message and press Send..."
          maxLength={1000}
          disabled={status !== 'connected' || sending}
        />
        <button
          type="submit"
          className="dark-pill-btn"
          disabled={status !== 'connected' || sending || !draft.trim()}
        >
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  );
}

export default RealTimeChat;

```


## Output
Capture manually from two browser windows open to `http://localhost:5173/` → **Messages**:
- Window 1 signed in as `alex@ideaspace.dev` showing green **Connected** badge and sent message.
- Window 2 signed in as `arun@ideaspace.dev` receiving the message instantly without refreshing.

*(No screenshots captured automatically because Chrome remote debugging is not enabled.)*

## Result
Two or more authenticated browser clients exchange messages instantaneously using Socket.IO, with full message history persisted in MongoDB and connection/error states displayed in the UI.
