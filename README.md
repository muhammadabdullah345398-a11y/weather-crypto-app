# AtmosX

AtmosX is a weather and cryptocurrency market dashboard built with Next.js and MySQL for Railway.

## Preview

Open index.html in a browser for a static dashboard preview with sample values. It does not replace the live Next.js app.

## Local development

Requirements: Node.js 22.18 or newer (the project pin is 22.18.0) and a running native MySQL 8.0+ server. Docker is not required.

1. Install and start MySQL directly on your machine.
2. Copy .env.example to .env; set MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, and MYSQLDATABASE=atmosx. The MySQL account needs permission to create databases.
3. Install packages with npm ci.
4. Run npm run db:create to create atmosx if it does not exist.
5. Run npm run db:migrate to create the app tables.
6. Start with npm run dev.

On Railway, provision its MySQL service and reference MYSQL_URL. Skip db:create there; Railway provisions the database service, and the web service pre-deploy applies Drizzle migrations.

AtmosX uses Open-Meteo for weather and CoinGecko for market data. CoinGecko can run without a key at its public access tier; set COINGECKO_API_KEY server-side if your chosen tier provides one. No weather key is required.

## Commands

- npm run dev — local development
- npm run build and npm start — production build and server
- npm run typecheck — TypeScript check
- npm run lint — ESLint
- npm test — Vitest unit tests
- npm run test:e2e — Playwright smoke test
- npm run db:create — create the local MySQL database if it does not exist
- npm run db:generate — generate reviewed Drizzle migrations
- npm run db:migrate — apply reviewed migrations, never reset production tables

The app requires a MySQL database for auth and health checks. Use real MySQL for migration and integration verification; SQLite is not supported.

## Features

- Global city search with hourly and 14-day forecasts through Open-Meteo
- Searchable CoinGecko market catalog with all active market listings paged 100 at a time, Binance live quotes where a spot pair exists, and seven-day trend charts
- Detailed world-weather and Markets pages with cached provider data
- Email/password accounts and private user data in MySQL
- Favourite cities and crypto watchlists
- Railway IaC and deployment guidance in RAILWAY_DEPLOYMENT.md

