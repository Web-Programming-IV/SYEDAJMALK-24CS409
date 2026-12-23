# EXP 1 – Introduction to MERN Stack

## Aim
To set up and run the **IdeaSpace** MERN Stack project (MongoDB, Express.js, React + Vite, Node.js) with separate `client/` and `server/` workspaces.

## Algorithm
1. Initialize the Node.js + Express backend in `server/` with CORS and JSON middleware.
2. Connect to MongoDB using Mongoose in `server/server.js`.
3. Initialize the React + Vite frontend in `client/`.
4. Start both servers and verify `http://localhost:5000` and `http://localhost:5173`.

## Software Required
- Node.js & npm
- MongoDB
- Express.js, Mongoose, CORS, dotenv
- React, Vite

## Program
**File 1: `server/package.json`**

```json
{
  "name": "server",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1",
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "commonjs",
  "dependencies": {
    "cors": "^2.8.6",
    "dotenv": "^18.0.10",
    "express": "^5.3.0",
    "jsonwebtoken": "^9.0.3",
    "mongoose": "^9.13.2"
  },
  "devDependencies": {
    "nodemon": "^3.1.14"
  }
}

```

**File 2: `server/server.js`**

```javascript
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const joinRequestRoutes = require('./routes/joinRequests');
const ideaRoutes = require('./routes/ideas');
const seedInitialData = require('./seed');

const app = express();

// Flutter Web and the Vite client use localhost during development.  Native
// Flutter clients do not send an Origin header, so they remain supported.
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const isLocalDevelopmentOrigin = (origin) =>
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin is not allowed by CORS.'));
    },
  })
);
app.use(express.json());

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
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/join-requests', joinRequestRoutes);
app.use('/api/ideas', ideaRoutes);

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

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
}

startServer();

```

**File 3: `client/package.json`**

```json
{
  "name": "client",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@eslint/js": "^10.0.1",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.0",
    "eslint": "^10.15.0",
    "eslint-plugin-react-hooks": "^7.1.1",
    "eslint-plugin-react-refresh": "^0.5.8",
    "globals": "^17.14.0",
    "vite": "^8.4.0"
  }
}

```

**File 4: `client/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>IdeaSpace â€“ Collaborative Idea Development Platform</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>

```

**File 5: `client/src/main.jsx`**

```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

```


## Output
- `Screenshots/Screenshot 2026-12-21 123148.png`
- `Screenshots/Screenshot 2026-12-21 123212.png`
- `Screenshots/Screenshot 2026-12-21 123844.png`

## Result
The **IdeaSpace** MERN Stack project was successfully set up and verified with both frontend and backend running.
