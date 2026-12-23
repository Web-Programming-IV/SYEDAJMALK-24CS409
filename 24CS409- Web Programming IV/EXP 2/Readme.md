# EXP 2 – Building REST APIs with Express.js and MongoDB

## Aim
To design and implement RESTful APIs using Express.js and MongoDB (Mongoose) for **IdeaSpace** (`users`, `ideas`, `projects`, and `joinRequests`).

## Files Included
- `server/server.js` – Express app setup, CORS, and route mounting.
- `server/models/` – `User.js`, `Idea.js`, `Project.js`, `JoinRequest.js`.
- `server/routes/` – `auth.js`, `ideas.js`, `projects.js`, `joinRequests.js`.
- `server/seed.js` – Initial MongoDB seed data.

## Running Instructions
```bash
cd server
cp .env.example .env
npm install
npm start
```

## Expected Output
- `GET /api/status` returns `{ "success": true, "dbConnected": true }`.
- `GET /api/ideas` and `GET /api/projects` return persisted MongoDB documents.
