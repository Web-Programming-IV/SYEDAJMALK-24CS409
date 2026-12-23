# EXP 5 – Form Validation and Error Handling in React

## Aim
To implement client-side form validation, loading states, and user-friendly error/success notifications across login, registration, idea publishing, project creation, and join request forms.

## Files Included
- `client/src/App.jsx` – Form validation (email format, password length, required fields), disabled submit states, and toast error/success banners.
- `server/` – Backend validation and HTTP `400`/`401`/`403`/`409` error responses.

## Running Instructions
```bash
cd server && npm install && npm start
cd client && npm install && npm run dev
```

## Expected Output
- Invalid form inputs display inline validation errors.
- API errors and successes display toast notifications without crashing the UI.
