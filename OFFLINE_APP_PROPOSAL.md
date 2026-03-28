# Offline App Proposal for Daily Invoice System

## Goal
- Turn the current system into a fully offline desktop application.
- Keep all data local on the device.
- Avoid internet dependency for daily operations.
- Preserve current workflows: products, invoices, reports, printing, and PDF export.

## Recommended Architecture
- Frontend: React (existing UI) running locally.
- Backend: NestJS (existing API) running on localhost inside the app runtime.
- Database: SQLite local file instead of cloud PostgreSQL.
- Packaging: Electron or Tauri to ship a Windows desktop executable.

## Why This Option
- Minimum disruption to current code structure.
- Reuse existing API/business logic.
- Stable performance without internet.
- Easy backup/restore using local files.

## Alternative Option (Not Preferred for Current Codebase)
- PWA + IndexedDB + Service Worker.
- Requires deeper rework because current logic is backend-first with Prisma.
- Better for browser-only products, less ideal for current architecture.

## Data Storage Strategy
- Use SQLite file, for example: data/invoice.db.
- Keep Prisma migrations for schema evolution.
- Store file in a writable OS path (AppData or application data folder).

## Core Offline Behavior
- App launches locally.
- Backend starts automatically in background.
- Frontend communicates with local API endpoint.
- All operations work without internet:
  - Product management
  - Invoice create/edit/search
  - Reporting (daily/weekly/monthly)
  - Thermal print + PDF export
  - Backup export/import

## Printing and PDF
- Keep current print templates.
- Keep thermal modes (80mm and 58mm).
- Keep Arabic PDF export flow with fallback path.
- No internet required for printing when all assets are local.

## Operational Considerations
- Define stable data path per user/device.
- Add automatic daily backup option.
- Add restore validation before import.
- Plan app update strategy to avoid migration breakage.
- Consider encrypted backups if sensitive business data exists.

## 3-Phase Execution Plan

### Phase 1: Local Database Migration
- Switch Prisma datasource from PostgreSQL to SQLite.
- Add new migration baseline for SQLite.
- Validate all core modules with real data:
  - Products
  - Invoices (create/edit)
  - Reports
  - Backup import/export

### Phase 2: Desktop Packaging
- Integrate Electron or Tauri wrapper.
- Start backend process from desktop runtime.
- Load frontend in desktop window.
- Build Windows installer (EXE).

### Phase 3: Production Hardening
- Add auto-backup schedule and retention policy.
- Add crash-recovery checks on startup.
- Add diagnostics/log file for support issues.
- Add settings page for:
  - Backup folder
  - Print defaults
  - Store metadata

## Multi-Device Note
- Offline-first means each device has its own local data by default.
- If later you need multi-device sync, add optional sync module in a future phase.

## Acceptance Criteria
- App runs with internet fully disconnected.
- Create/edit/search invoices works normally.
- Reports compute from local DB correctly.
- Printing/PDF works without external services.
- Backup file can restore data on same or another machine.
