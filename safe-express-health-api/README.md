# Safe Express Health API

A minimal Express service that serves a same-origin connection-monitor page and a health endpoint.

## Routes

- `GET /` — serves the safe connection-monitor UI from `public/index.html`.
- `GET /health` — returns HTTP 200 and JSON health status.
- `GET /app.css` and `GET /app.js` — static monitor assets.

This service intentionally has no phone, SMS, call, OTP, proxy, or message-sending routes. Paths such as `/attack`, `/send`, and `/sms` are not implemented and return 404.

## Security

- Helmet security headers and its default Content Security Policy.
- External CSS and JavaScript assets; no inline script or style.
- Exact-origin CORS allowlist for approved external frontends.
- Health endpoint rate limit: 60 requests per minute per client.
- No secrets or personal identifiers are stored in source code.
- Railway provides the listening port through `PORT`.

## Environment

Set `FRONTEND_ORIGINS` to a comma-separated list of exact HTTPS origins allowed to read the health endpoint from another site. The monitor itself is served by Express and checks `/health` on the same origin, so it does not depend on Vercel CORS or preview protection.

## Local use

```sh
npm install
npm test
npm start
```

Open `http://localhost:3000/` for the monitor and `http://localhost:3000/health` for JSON.

## Railway deployment

Set the service root directory to `safe-express-health-api`, start command to `npm start`, and healthcheck path to `/health`. Use Node.js 22 or later.
