# EXP 4 – User Authentication with JWT

## Aim
To implement secure user registration, login, and protected API routes using standard three-part JSON Web Tokens (`jsonwebtoken`).

## Files Included
- `server/middleware/auth.js` – `jwt.sign()` (`expiresIn: '7d'`) and `jwt.verify()` middleware (`requireAuth`).
- `server/routes/auth.js` – `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`.
- `client/src/App.jsx` & `client/src/api.js` – Login/Register UI and `Authorization: Bearer <token>` header.

## Running Instructions
```bash
cd server
cp .env.example .env
npm install
npm start
```
```bash
cd client
npm install
npm run dev
```

## Expected Output
- Login returns a standard 3-part JWT (`header.payload.signature`).
- Protected routes (`/api/ideas`, `/api/projects`) succeed with a valid Bearer token and return HTTP `401` when missing, invalid, or expired.
