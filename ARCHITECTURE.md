# Architecture

This document describes how the three tiers communicate, what each container does, and the design decisions behind the local development stack.

## High-level flow

```
Browser
   │
   ▼
┌─────────────────────────────────────┐
│  Frontend container (Nginx :80)     │
│  - Serves React static files        │
│  - Reverse-proxies /api/* → backend │
└─────────────────────────────────────┘
   │ (internal Docker network)
   ▼
┌─────────────────────────────────────┐
│  Backend container (Node :3001)     │
│  - Express API                      │
│  - GET /api/messages                │
│  - POST /api/messages               │
└─────────────────────────────────────┘
   │ (internal Docker network)
   ▼
┌─────────────────────────────────────┐
│  Database container (Postgres :5432)│
│  - Persistent volume: db-data       │
│  - Schema initialized on backend    │
│    startup (CREATE TABLE IF NOT     │
│    EXISTS)                          │
└─────────────────────────────────────┘
```

## Tier responsibilities

### Frontend tier

A React 18 single-page application built with Vite, served as static files by Nginx.

The Dockerfile uses a **multi-stage build**: a Node stage compiles the React source into static HTML/CSS/JS, then a separate Nginx stage copies only the compiled output into a fresh, minimal image. The final image contains no Node.js, no `node_modules`, and no source code — only Nginx and built assets. This keeps the image around 25 MB instead of several hundred.

Nginx serves two roles:

1. **Static file server** for the SPA. The `try_files $uri $uri/ /index.html` directive ensures that client-side routing works — any unknown path falls back to `index.html` so React Router can handle it.
2. **Reverse proxy** for `/api/*`. Browser requests to `/api/messages` are forwarded to the backend container at `http://backend:3001`. This means the browser only ever talks to one host, eliminating CORS concerns and keeping the backend off the public network in production.

### Backend tier

A Node.js 20 + Express API. Three endpoints: `/health` for liveness checks, `GET /api/messages` to list messages, and `POST /api/messages` to create them.

The database connection uses `pg.Pool` (a connection pool) rather than opening a fresh connection per request. Connection details come from the `DATABASE_URL` environment variable — never hardcoded. This is the same configuration pattern used by ECS task definitions and Kubernetes ConfigMaps/Secrets.

Schema initialization happens on startup via `CREATE TABLE IF NOT EXISTS`. This is intentionally idempotent: containers restart frequently in production, and startup must be safe to repeat.

### Database tier

PostgreSQL 16, running from the official `postgres:16-alpine` image. No custom Dockerfile needed — the image is used as-is, with credentials and database name supplied via environment variables.

Data persists in a Docker named volume (`db-data`) mounted at `/var/lib/postgresql/data`. Without this volume, every `docker compose down` would wipe the database. The volume survives container removal and is only deleted when explicitly requested with `docker compose down -v`.

A healthcheck (`pg_isready`) ensures the backend doesn't try to connect before Postgres has finished initializing. The backend's `depends_on: condition: service_healthy` blocks startup until the healthcheck passes.

## Service discovery

Containers find each other by **service name**, not IP address. Docker Compose automatically creates a private bridge network and registers each service as a DNS hostname on that network. The backend's `DATABASE_URL` references `db:5432`; Nginx's `proxy_pass` references `http://backend:3001`. Docker resolves these names to the current container IPs.

This is the simplest form of a pattern that scales all the way up:

| Environment    | Service discovery mechanism             |
|----------------|-----------------------------------------|
| Docker Compose | Built-in bridge network DNS             |
| ECS            | Service Connect (managed Cloud Map DNS) |
| EKS            | CoreDNS resolving Kubernetes Services   |

Same idea, different implementations.

## Why a managed database in production

Postgres runs as a container locally for convenience, but the production deployments (ECS and EKS) will use Amazon RDS instead. Stateful workloads in containers — especially primary databases — introduce hard problems around storage, backups, failover, and replication that managed services solve out of the box. Almost no production team runs their primary database inside their own ECS or EKS cluster.

## Security notes

The current setup is intentionally insecure for local development:

- The Postgres password is hardcoded in `docker-compose.yml`.
- Port 5432 is exposed on the host so external tools can connect for debugging.
- Port 3001 is exposed on the host so the backend can be tested directly.

In production:

- Secrets will move to AWS Secrets Manager and be injected into containers at runtime.
- The database will not be reachable from outside the VPC.
- The backend will not be publicly exposed — only the frontend's load balancer will accept traffic from the internet.

## Configuration via environment variables

All runtime configuration is supplied through environment variables (the [12-factor app](https://12factor.net/config) approach):

| Variable        | Used by  | Purpose                          |
|-----------------|----------|----------------------------------|
| `DATABASE_URL`  | backend  | Postgres connection string       |
| `PORT`          | backend  | HTTP port the API listens on     |
| `POSTGRES_USER` | db       | Initial superuser                |
| `POSTGRES_DB`   | db       | Initial database name            |

The same image runs unchanged in development, ECS, and EKS — only the values of these variables differ between environments.