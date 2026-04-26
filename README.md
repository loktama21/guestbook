# Guestbook

A three-tier containerized application built for learning ECS and EKS deployment patterns. Same containers, deployed to both platforms, comparing how each handles the same workload.

## Stack

- **Frontend**: React 18 (Vite), served by Nginx
- **Backend**: Node.js 20 + Express
- **Database**: PostgreSQL 16
- **Local orchestration**: Docker Compose

## Project structure

```
guestbook/
├── docker-compose.yml      # Local development stack
├── README.md               # This file
├── ARCHITECTURE.md         # Detailed architecture
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── server.js           # Express API
│   └── db.js               # Postgres connection + init
└── frontend/
    ├── Dockerfile          # Multi-stage: Node build → Nginx serve
    ├── nginx.conf          # SPA routing + /api reverse proxy
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        └── App.jsx
```

## Prerequisites

- Docker Desktop (with WSL 2 backend on Windows)
- Git

## Run locally

From the project root:

```bash
docker compose up --build
```

Then open http://localhost:8080 in your browser.

To stop and clean up:

```bash
docker compose down
```

To wipe the database and start fresh:

```bash
docker compose down -v
```

## API endpoints

| Method | Path            | Description           |
|--------|-----------------|-----------------------|
| GET    | /health         | Liveness check        |
| GET    | /api/messages   | List all messages     |
| POST   | /api/messages   | Create a new message  |

The backend is exposed at `http://localhost:3001` for direct testing. In production deployments, it will not be publicly exposed — all traffic flows through the frontend's Nginx reverse proxy.


## License

MIT