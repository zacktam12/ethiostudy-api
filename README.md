# EthioStudy API

NestJS + Prisma API for the EthioStudy platform.

## Prerequisites

- Node.js 20+ (LTS recommended)
- npm 9+
- PostgreSQL 14+

## Step-by-step setup

1. Install dependencies

   ```bash
   npm install
   ```

2. Create your environment file

   ```bash
   # macOS/Linux
   cp .env.example .env

   # Windows PowerShell
   Copy-Item .env.example .env
   ```

3. (Optional) Start PostgreSQL with Docker

   ```bash
   docker compose up -d
   ```

   If you use Docker, set `DATABASE_URL` to:

   ```
   postgresql://ethiostudy:ethiostudy@localhost:5432/ethiostudy?schema=public
   ```

4. Update environment variables in `.env`
   - `DATABASE_URL`: PostgreSQL connection string
   - `PORT`: API port (defaults to 3000)

5. Set up the database

   If migrations exist:

   ```bash
   npx prisma migrate dev
   ```

## Rate Limiting

To prevent API abuse, rate limiting is implemented:

- **Global Limit**: 100 requests per minute per IP.
- **Auth Endpoints**: 20 requests per minute per IP.
- **Response Headers**:
    - `X-RateLimit-Limit`: The maximum number of requests.
    - `X-RateLimit-Remaining`: The number of requests remaining in the current window.
    - `X-RateLimit-Reset`: The time (in seconds) until the rate limit resets.
- **Exceeded Limit**: Returns `429 Too Many Requests`.

## Database Management

   If you are starting fresh without migrations:

   ```bash
   npx prisma db push
   ```

   Generate Prisma client:

   ```bash
   npx prisma generate
   ```

6. Start the API (watch mode)

   ```bash
   npm run start:dev
   ```

## Useful scripts

- `npm run start`: start the app
- `npm run start:dev`: start in watch mode
- `npm run build`: build for production
- `npm run start:prod`: run the built app
- `npm run lint`: run eslint

## Testing

```bash
npm run test
npm run test:e2e
```

## Project structure

- `src/`: NestJS application source
- `prisma/`: Prisma schema and migrations
- `test/`: E2E tests

## Environment variables

See .env.example for the full list of required variables.
