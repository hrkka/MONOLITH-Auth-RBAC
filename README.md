# MONOLITH — Full-Stack Auth & RBAC Platform

Full-stack **Authentication (JWT)** and **Role-Based Access Control (RBAC)** platform built with **React 19, TypeScript, Vite, Node.js, Express 5, and SQLite** — featuring a minimalist **Black & White (Light / Dark)** interface, a live interactive permission matrix, and a persisted security audit trail.

---

## Use Cases & Screenshots

### 1. Split-Screen Authentication & Instant Demo Roles (White Mode)
Sign in or register new accounts with strong password validation (`8+` characters, number, and special character), password visibility toggles, and 1-click demo login buttons for **Admin**, **Manager**, and **Member** roles.

![MONOLITH Login in White Mode](docs/screenshots/01-login-white-mode.png)

### 2. Users & Roles Directory (Admin Full Access)
Manage team accounts in responsive **Grid** or **List** views with live search, multi-filters (role, status, department), native `<dialog>` modals for creating/editing users, and hierarchy-aware action menus.

![MONOLITH Users Directory Dashboard](docs/screenshots/02-users-dashboard-admin.png)

### 3. Live RBAC Permission Matrix (Black Mode)
Inspect all three hierarchical roles (**Admin**, **Manager**, **Member**) and toggle granular permissions (`users:*`, `roles:*`, `audit:read`) in real time with SQLite persistence and admin self-lockout protection.

![MONOLITH Roles and Permissions Matrix in Black Mode](docs/screenshots/03-roles-matrix-black-mode.png)

### 4. Role-Based Access Enforcement (Member Read-Only Mode)
When signed in as a **Member**, restricted actions (`+ Add User`, edit/delete menus) are disabled in the UI and protected endpoints such as `Audit Log` (`audit:read`) are blocked by both the frontend and Express RBAC middleware (`403 Forbidden`).

![MONOLITH RBAC Member Restricted View](docs/screenshots/04-rbac-member-restricted.png)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Lucide Icons, modern CSS (`color-scheme`, `light-dark()`, native `<dialog>`).
- **Backend:** Node.js (ESM), Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`.
- **Database:** Node's built-in SQLite (`node:sqlite`) with automatic schema initialization, disk persistence, and `:memory:` isolation for tests.
- **Testing:** `node:test` + `supertest` (API & RBAC integration tests) and `Vitest` + `@testing-library/react` (UI tests).

---

## Default Role Matrix

| Role | Level | Default Permissions |
| --- | :---: | --- |
| **Admin** | 3 | `users:read`, `users:create`, `users:update`, `users:delete`, `roles:read`, `roles:manage`, `audit:read` |
| **Manager** | 2 | `users:read`, `users:create`, `users:update`, `roles:read`, `audit:read` *(cannot create/modify Admins)* |
| **Member** | 1 | `users:read`, `roles:read` *(read-only directory & roles)* |

## Demo Credentials

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@monolith.dev` | `Admin123!` |
| **Manager** | `manager@monolith.dev` | `Manager123!` |
| **Member** | `member@monolith.dev` | `Member123!` |

---

## Getting Started

```bash
# 1. Install dependencies for both server and client
npm run install:all

# 2. Start the Express API (default port 4000)
npm run dev:server

# 3. In a second terminal, start the React frontend (default port 5173)
npm run dev:client
```

## Running Tests & Production Build

```bash
# Run backend API/RBAC tests and frontend Vitest suite
npm test

# Type-check and build the React client for production
npm run build
```

## Project Structure

```text
├── client/                  # React 19 + TypeScript + Vite frontend
│   ├── public/              # Static assets (architectural hero image)
│   └── src/
│       ├── components/      # AuthPage, DashboardPage, RolesView, AuditView, Modals
│       ├── hooks/           # useColorScheme (Light/Dark monochrome sync)
│       └── test/            # Vitest + React Testing Library tests
├── server/                  # Express 5 + JWT + SQLite backend
│   ├── src/
│   │   ├── config/          # RBAC permission catalog & default roles
│   │   ├── db/              # SQLite schema, seed data, audit helper
│   │   ├── middleware/      # JWT authentication & requirePermission()
│   │   └── routes/          # /api/auth, /api/users, /api/roles, /api/audit
│   └── tests/               # node:test + Supertest integration suite
└── docs/screenshots/        # Use-case screenshots for documentation
```
