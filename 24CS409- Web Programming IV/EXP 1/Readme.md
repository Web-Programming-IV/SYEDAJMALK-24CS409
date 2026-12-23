# EXP 1 – Introduction to MERN Stack

## Aim
To set up and run the **IdeaSpace** MERN Stack project (MongoDB, Express.js, React + Vite, Node.js) with separate `client/` and `server/` workspaces.

## Implementation
- **Frontend (`client/`):** React + Vite application (`App.jsx`, `api.js`, `App.css`, `index.css`).
- **Backend (`server/`):** Express.js server (`server.js`) connected to MongoDB via Mongoose.

## Running Instructions
1. **Backend:**
   ```bash
   cd server
   cp .env.example .env
   npm install
   npm start
   ```
2. **Frontend:**
   ```bash
   cd client
   npm install
   npm run dev
   ```

## Expected Output
- Express server running at `http://localhost:5000` with `MongoDB connected successfully!`.
- React frontend running at `http://localhost:5173`.
