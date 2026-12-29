# ImportHub

A marketplace where exporters list stock and importers request it. An import holds its stock at once, then moves from requested to confirmed, shipped and delivered.

Live site: https://import-export-hub-client.vercel.app

| Light | Dark |
| --- | --- |
| ![ImportHub home page in the light theme](./docs/screenshots/home-light.png) | ![ImportHub home page in the dark theme](./docs/screenshots/home-dark.png) |

| Folder | What it is |
| --- | --- |
| `backend/` | API: Node 22, Express, MongoDB, Firebase Admin ([README](./backend/README.md)) |
| `import-export-hub-client/` | Website: React, Vite, Tailwind, Firebase Auth. A separate repository, included as a submodule. |

## Get the code

```bash
git clone --recurse-submodules https://github.com/MSabbirHossen/export-import-project.git
```

Already cloned it without the website? Run `git submodule update --init`.

Setup, deployment and the database migration are in [SETUP_DOCUMENTATION.md](./SETUP_DOCUMENTATION.md).

## Roles

- **Importer**: requests products, changes or cancels a request until it is confirmed, marks it received.
- **Exporter**: lists products, confirms, ships or cancels orders.
- **Both**: one account that does both. People can switch role in their profile.

No payments pass through the site. The exporter sees the importer's name and email and arranges payment and delivery directly.

License: ISC
