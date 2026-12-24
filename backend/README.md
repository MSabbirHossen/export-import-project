# ImportHub API

Express and MongoDB. Firebase issues the sign-in tokens; the API verifies them on each request.

```bash
npm install
cp .env.example .env
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs with reload |
| `npm start` | Runs the server |
| `npm test` | Tests against a temporary in-memory MongoDB. No setup needed. |
| `npm run db:migrate` | Lists what an old database needs; add `-- --apply` to change it |

Every endpoint is described at `/api/docs`. Settings are explained in `.env.example`.

## Rules worth knowing

- **Stock** has one source: `availableQuantity`. Requests take from it with a single conditional update, so two people cannot buy the last item. Cancelling returns it once.
- **Order status** goes pending, confirmed, shipped, delivered. The exporter moves it on and can cancel before shipping. The importer can change or cancel only while it is pending, and can mark a shipped import delivered.
- **Personal data**: only the exporter of a product sees who ordered it. Site-wide analytics need an admin (`ADMIN_UIDS`, or an `admin: true` Firebase claim).
- **Limits** are counted in memory, so each server instance counts separately.

## Layout

`src/app.js` builds the app, `src/routes` maps addresses, `src/middlewares` checks identity and input, `src/controllers` does the work and `src/models` defines the data. `api/index.js` is the Vercel entry point.
