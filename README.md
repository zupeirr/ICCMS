# Nexora Technologies — Intern Completion & Certificate Management System

**Document Reference:** NXT/TECH/PROP/2026/001  
**Version:** 1.0  

A full-stack TypeScript web platform for managing internship completion questionnaires, project deliverables & technical reviews, certificate payment verification, automated eligibility assessment, PDF certificate generation, and public certificate verification.

## Architecture & Tech Stack

- **Frontend:** React 18, TypeScript, React Router 7, Vite 6, Tailwind CSS 4, Lucide React, Recharts, Sonner
- **Backend:** Node.js, Express 5, TypeScript, Sequelize 6, Helmet, express-rate-limit, Multer, JWT (HTTP-only cookies), bcryptjs, PDFKit, ExcelJS, Resend
- **Database:** MySQL (production via `DB_DIALECT=mysql`) and SQLite (local development/testing via `DB_DIALECT=sqlite`)

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment:**
   Copy `backend/.env.example` to `backend/.env` (created automatically if you ran setup) and adjust MySQL/Resend settings as needed.
3. **Run backend & frontend in development:**
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
4. **Run automated backend security & workflow tests:**
   ```bash
   npm test
   ```
5. **Build for production:**
   ```bash
   npm run build
   ```

## Access Credentials

| Role | Username / Application ID | Initial Password | Notes |
|---|---|---|---|
| **Test Intern** | `NXT-2026-00001` | `TestIntern@2026!` | Ready-to-test intern account |
| **Interns (72 Roster)** | Assigned Application ID (e.g. `NXT-2026-01140`) | Same as Application ID | Forces strong password change on first login |
| **Administrator** | `sysadmin` | `Admin@2026!` | Single administrator login with full system access |

## Public Certificate Verification

Visit `/verify` (or `/verify/NXT-CERT-2026-0001`) to verify an issued certificate without exposing private intern or payment records.
