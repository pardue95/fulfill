# FULLfill

A baby shower gift registry: expecting mothers build wishlists, and gifters mark what they've bought so nobody buys the same thing twice.

This is a rebuild of the 2022 bootcamp project [group-5-project-3](https://github.com/pardue95/group-5-project-3) on current tools. **Status: phase 2 of 5.** The API is done: accounts, wishlists, gifts and purchase tracking. The pages that use it come in phase 3.

| Phase | What it covers | Status |
|---|---|---|
| 1. Skeleton + pipeline | Workspaces, TypeScript, API, web app, CI, Render deploy | Done |
| 2. Port the API | Users, wishlists and gifts; ownership rules; login cookie; API tests | Done |
| 3. Port the front end | Registry pages with typed GraphQL hooks; end-to-end test | Next |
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

You need Node.js 22.18 or later (`node -v` shows yours) and a MongoDB database: either MongoDB on your machine, for example `docker run --rm -p 27017:27017 mongo:8`, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

```bash
git clone https://github.com/pardue95/fulfill.git
cd fulfill
npm install
cp .env.example .env     # then set MONGODB_URI in .env if you're not using a local MongoDB
npm run seed -- --demo   # optional: the gift catalog plus demo accounts
npm run dev
```

`npm run seed -- --demo` creates two mothers (maria@example.com, jen@example.com) and two gifters (tom@example.com, ana@example.com), all with the password `password123`. Running the seed again adds nothing twice, and it never deletes anything.

The web app opens on http://localhost:5173 and talks to the API on port 3001. GraphQL's explorer is at http://localhost:3001/graphql in development.

Other commands:

| Command | What it does |
|---|---|
| `npm run typecheck` | Type-checks every package |
| `npm test` | Runs the API and web tests. The API tests need `TEST_MONGODB_URI` pointing at a MongoDB they can create and drop test databases on. |
| `npm run seed` | Adds the gift catalog; with `-- --demo`, demo accounts too |
| `npm run build` | Builds every package for production |
| `npm start` | Runs the built app (API plus web) on `PORT` |

## The API

GraphQL at `/graphql`. In development, open http://localhost:3001/graphql for an explorer with the full schema and its descriptions.

- **Accounts:** `signUp`, `logIn` and `logOut`. A login is an httpOnly cookie that page scripts can't read, valid for 7 days. Sign-up and log-in are limited to 10 attempts per 15 minutes.
- **Wishlists:** only expecting mothers create them, and only the owner can change one. Anyone with a wishlist's link can view it.
- **Gifts:** the owner adds gifts from the shared catalog or her own, and removes them.
- **Purchases:** any logged-in user except the owner can mark a gift as bought. Only the person who marked it can undo it, and nobody can see who bought what. If two people mark the same gift at the same moment, exactly one of them gets it.
- **Privacy:** you only ever see your own email address. Listing wishlists or looking up a user needs a login.

## Configuration

| Variable | Needed | Meaning |
|---|---|---|
| `JWT_SECRET` | In production | Signs login tokens. At least 32 characters. The server refuses to start in production without it. |
| `MONGODB_URI` | Yes | MongoDB connection string. The server won't start without it. |
| `PORT` | No | Defaults to 3001. Hosts usually set it. |

## Deploy to Render (free)

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Add a database user, allow access from anywhere (Render's free plan has no fixed address), and copy the connection string with a database name added, such as `.../fulfill?retryWrites=true`.
2. In Render, choose **New > Blueprint** and pick this repository. `render.yaml` sets up the service: the free plan, build and start commands, the `/healthz` health check, and a generated `JWT_SECRET`.
3. Paste the Atlas connection string when Render asks for `MONGODB_URI`.
4. Fill the gift catalog once: on your computer, with `MONGODB_URI` in `.env` set to the Atlas string, run `npm run seed`.

After that, every push to `main` deploys once the GitHub Actions checks pass. On the free plan the service sleeps after 15 minutes without visitors, and the next visit takes about a minute to wake it.

A `Dockerfile` is included for other container hosts. It hasn't been built yet, so treat it as a starting point.
