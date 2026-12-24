# Setup and deployment

You need Node 22 or newer, a MongoDB database (Atlas works) and a Firebase project.

## 1. Firebase

1. In Authentication, turn on the Email/Password and Google providers.
2. Under Authentication > Settings > Authorized domains, add every domain the site runs on.
3. Project settings > General > Your apps gives the website's `VITE_FIREBASE_*` values.
4. Project settings > Service accounts > Generate new private key gives the API's `FIREBASE_*` values. Never commit that file.

Firestore is not used. MongoDB holds all profiles, products, imports and notifications.

## 2. Run it locally

API, at http://localhost:5000/api:

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Website, at http://localhost:5173:

```bash
cd import-export-hub-client
npm install
cp .env.example .env.local
npm run dev
```

The API documentation is at http://localhost:5000/api/docs.

## 3. Deploy

Both apps run on Vercel as separate projects, with `backend` and the client repository as their roots.

- **API**: set the variables in `backend/.env.example`, with `NODE_ENV=production` and your site in `FRONTEND_URLS`.
- **Website**: set the variables in its `.env.example`. If the API address or Firebase project changes, update the `Content-Security-Policy` in `vercel.json` too, or the browser will block the requests.

Deploy the API first: this version of the website needs its new endpoints.

`/api/health` says the API is up. `/api/health/ready` also checks the database, so point uptime monitoring there.

## 4. Upgrade an existing database

Version 2 keeps one stock number, `availableQuantity`, and stores the exporter on each import. Old records still work, but tidy them once. Take a backup, then see what would change:

```bash
cd backend
npm run db:migrate
```

Apply it:

```bash
npm run db:migrate -- --apply
```

It uses the `MONGODB_URI` in `backend/.env` and is safe to run again.
