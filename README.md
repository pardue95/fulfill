# FULLfill

A baby shower gift registry: expecting mothers build wishlists, and gifters mark what they've bought so nobody buys the same thing twice.

This is a rebuild of the 2022 bootcamp project [group-5-project-3](https://github.com/pardue95/group-5-project-3) on current tools. **Status: phase 1 of 5.** The skeleton and the deploy pipeline are in place; the registry features come next.

| Phase | What it covers | Status |
|---|---|---|
| 1. Skeleton + pipeline | Workspaces, TypeScript, API, web app, CI, Render deploy | Done |
| 2. Port the API | Users, wishlists and gifts; ownership rules; login cookie; API tests | Next |
| 3. Port the front end | Registry pages with typed GraphQL hooks; end-to-end test | |
| 4. Data | Seed data, or a migration from the old app | |
| 5. New features | Shareable wishlist links, guest invites, progress messages | |

## Stack

- **Web:** React 19, Vite, React Router, Chakra UI, Apollo Client
- **API:** Node.js, Express 5, Apollo Server (GraphQL), Mongoose, Zod
- **Database:** MongoDB (MongoDB Atlas in production)
- **Language:** TypeScript throughout
- **Hosting:** one Render web service that serves both the API and the built web app

## Layout

```
apps/api         Express + GraphQL server; serves apps/web/dist in production
apps/web         React app
packages/shared  Types and constants used by both
```

## Run it locally

Requires Node.js 22.18 or later.

```bash
npm install
cp .env.example .env    # optional for now: the skeleton runs without a database
npm run dev
```

The web app opens on http://localhost:5173 and talks to the API on port 3001. GraphQL's explorer is at http://localhost:3001/graphql in development.

Other commands:

| Command | What it does |
|---|---|
| `npm run typecheck` | Type-checks every package |
| `npm test` | Runs the API and web tests |
| `npm run build` | Builds every package for production |
| `npm start` | Runs the built app (API plus web) on `PORT` |

## Configuration

| Variable | Needed | Meaning |
|---|---|---|
| `JWT_SECRET` | In production | Signs login tokens. At least 32 characters. The server refuses to start in production without it. |
| `MONGODB_URI` | Not yet | MongoDB connection string. Without it the app starts with no database, and `/healthz` reports `not-configured`. |
| `PORT` | No | Defaults to 3001. Hosts usually set it. |

## Deploy to Render (free)

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and copy its connection string. You can skip this until phase 2.
2. In Render, choose **New > Blueprint** and pick this repository. `render.yaml` sets up the service: the free plan, build and start commands, the `/healthz` health check, and a generated `JWT_SECRET`.
3. Paste the Atlas connection string when Render asks for `MONGODB_URI`, or leave it empty for now.

After that, every push to `main` deploys once the GitHub Actions checks pass. On the free plan the service sleeps after 15 minutes without visitors, and the next visit takes about a minute to wake it.

A `Dockerfile` is included for other container hosts. It hasn't been built yet, so treat it as a starting point.
