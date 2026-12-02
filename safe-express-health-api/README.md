# Safe Express Health API

A minimal Express service for checking backend availability.

## Routes

- `GET /` — service information.
- `GET /health` — returns HTTP 200 and JSON health status.

This service intentionally has no phone, SMS, call, OTP, proxy, or message-sending routes.

## Security

- Helmet security headers.
- Exact-origin CORS allowlist.
- Rate limit: 60 health requests per minute per client.
- No secrets or personal identifiers are stored in source code.
- Railway provides the listening port through `PORT`.

## Environment

Set `FRONTEND_ORIGINS` to a comma-separated list of exact HTTPS frontend origins. Example:

```text
https://callflow-lab.vercel.app,https://your-preview-domain.vercel.app
```

The default allowlist is `https://callflow-lab.vercel.app`.

## Local use

```bash
npm install
npm start
```

Open `http://localhost:3000/health`.

## Railway deployment

Set the service root directory to `safe-express-health-api`, start command to `npm start`, and healthcheck path to `/health`. Railway should use Node.js 22 or later.
