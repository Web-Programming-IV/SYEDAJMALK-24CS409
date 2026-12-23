# EXP 4 – User Authentication with JWT

## Aim
To implement secure user registration, login, and protected API routes using standard three-part JSON Web Tokens (`jsonwebtoken`).

## Algorithm
1. Hash passwords using `crypto.scryptSync` in `server/middleware/auth.js`.
2. Generate a standard 3-part JWT (`header.payload.signature`) on login/register using `jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' })`.
3. Verify incoming `Authorization: Bearer <token>` headers using `jwt.verify()` in `requireAuth`.
4. Store and send the token from `client/src/App.jsx` and `client/src/api.js`.

## Software Required
- Node.js & Express.js
- jsonwebtoken
- MongoDB & Mongoose
- React + Vite

## Program
**File 1: `server/middleware/auth.js`**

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

    const decoded = jwt.verify(token, getJwtSecret());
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
  hashPassword,
  verifyPassword,
  requireAuth,
};

```

**File 2: `server/routes/auth.js`**

```javascript
const express = require('express');
const User = require('../models/User');
const {
  signToken,
  hashPassword,
  verifyPassword,
  requireAuth,
} = require('../middleware/auth');

const router = express.Router();

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required.' });
    }
    if (!cleanEmail || !/^[^@]+@[^@]+\.[^@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      passwordHash: hashPassword(password),
      role: (role || 'Creative Member').trim(),
    });

    const token = signToken({ userId: user._id });
    return res.status(201).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !/^[^@]+@[^@]+\.[^@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Valid email is required.' });
    }
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken({ userId: user._id });
    return res.json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({
    success: true,
    user: formatUser(req.user),
  });
});

module.exports = router;

```

**File 3: `server/models/User.js`**

```javascript
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    default: 'Creative Member',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', userSchema);

```

**File 4: `client/src/api.js`**

```javascript
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

  voteIdea: (id, token) =>
    request(`/ideas/${id}/vote`, { method: 'PUT' }, token),
};

```


## Output
- `Screenshots/output.jpeg`
- `Screenshots/Screenshot 2026-12-21 121231.png`

## Result
Standard three-part JWT authentication was successfully implemented and verified on protected routes.
