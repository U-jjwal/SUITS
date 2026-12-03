# Suits

## Run locally

Use Node.js 22.5 or newer (the server uses Node's built-in SQLite support):

```powershell
npm start
```

Open `http://localhost:3000`. The app creates its SQLite database and a development JWT signing secret in `data/` on first start. Keep `data/` private and out of version control.

In production, set `NODE_ENV=production` and provide a long, random `JWT_SECRET` and a private `SUITS_ADMIN_TOKEN` before starting the server. Production session cookies are marked Secure and require HTTPS.

## Lawyer verification

New lawyer profiles remain hidden from the directory until an administrator approves them. Configure `SUITS_ADMIN_TOKEN`, then use this token in the `x-admin-token` header:

```powershell
$headers = @{ "x-admin-token" = $env:SUITS_ADMIN_TOKEN }
Invoke-RestMethod -Uri "http://localhost:3000/api/admin/lawyers/pending" -Headers $headers
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/admin/lawyers/LAWYER_ID/approve" -Headers $headers
```

Only provide the admin token to trusted administrators; do not put it in browser code.

## Tests

```powershell
npm test
```

## Motion tuning

The animation layer is isolated in `animations.css` and `animations.js`. Adjust the CSS durations for headline words (`800ms`) and stagger (`80ms`), statue entrance (`1200ms`), card float (`5.5s`, `6px`), chart bars (`900ms`, `85ms`), button hover (`220ms`), or navbar fade (`700ms`). Change the statue parallax factor (`0.08`) in `animations.js`. Reduced-motion preferences disable the motion automatically.
