# EthioStudy API

NestJS + Prisma API for the EthioStudy platform.

## Prerequisites

- Node.js 20+ (LTS recommended)
- npm 9+
- PostgreSQL 14+

## Step-by-step setup

1. Install dependencies

   ```bash
   npm install --legacy-peer-deps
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

## CI/CD and Deployment (GitHub Actions to AWS EC2)

This project uses **GitHub Actions** and **PM2** to automate deployments to an AWS EC2 instance anytime changes are pushed to the `main` branch.

### Prerequisites

Ensure the following **Secrets** are added to your GitHub repository (`Settings` -> `Secrets and variables` -> `Actions`):

- `EC2_HOST`: The public IP or DNS of the EC2 instance.
- `EC2_USER`: The SSH username (typically `ubuntu`).
- `EC2_SSH_KEY`: The private SSH key for accessing the instance.
- `APP_DIR`: The absolute path where the project resides on EC2 (e.g., `/home/ubuntu/ethiostudy-api`).

### How CI/CD Automates Deployment

1. Code is pushed to `main`.
2. A GitHub Action (`.github/workflows/deploy.yml`) gets triggered.
3. The Action connects to your EC2 instance via SSH.
4. Action lands in the `APP_DIR`, pulls the latest code (`git pull origin main`).
5. Installs dependencies using `npm install --legacy-peer-deps`.
6. Compiles TypeScript codebase using `npm run build`.
7. Reloads the application without downtime using PM2.

### Server Commands & Maintenance

**Check PM2 status and logs:**
```bash
pm2 status                # View running processes
pm2 logs ethiostudy-api   # Tail realtime logs
pm2 monit                 # View a detailed performance dashboard
```

**Restart or manage manually via PM2:**
```bash
pm2 restart ethiostudy-api # Soft restart
pm2 stop ethiostudy-api    # Stop the app
pm2 start ecosystem.config.js --env production 
```

**Debugging Failed Deployments**
1. Review the logs from the GitHub Actions dashboard.
2. SSH into your EC2 server to check application logs using `pm2 logs ethiostudy-api --lines 100`.
3. Check for specific Node/Prisma compilation errors via `npm run build` locally or on the server.

