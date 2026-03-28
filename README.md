# Daily Invoice App (NestJS + React)

Arabic-first daily invoicing system.

## Stack

- Backend: NestJS + Prisma + PostgreSQL
- Frontend: React + Vite + TypeScript
- Shared contracts: workspace package

## Quick Start

1. Install dependencies:
   npm install
2. Copy backend env:
   copy apps\\backend\\.env.example apps\\backend\\.env
3. Run database migration:
   npm run prisma:migrate
4. Start development:
   npm run dev

## MVP Features

- Product management with fixed unit type (`PIECE` or `KG`)
- Daily invoice creation with server-side total calculations
- Invoice listing with date/search filters
- Daily report summary
- Arabic RTL UI and print/PDF-friendly invoice view
