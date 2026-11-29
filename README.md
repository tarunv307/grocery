# Grocery ERP — Retail Store & Voice AI Management System

Production-ready Grocery Store Management ERP & POS built with **FastAPI**, **PostgreSQL (Supabase)**, **React + TypeScript + Vite + Tailwind CSS**, and **Sarvam AI** (`saaras:v4` STT + `bulbul:v3` TTS with `priya`).

## Features

- **25 ERP Modules:** Dashboard, POS Billing, Products, Categories, Inventory, Stock Movements, Purchases + OCR Bill Import, Suppliers, Customers & Udhaar Ledger, Sales History + PDF Invoices, Sales/Purchase Returns, Expiry, Wastage, Expenses, Cash Register Shifts, Employees, Attendance, Reports & Analytics, Accounts Ledger, Notifications, Store Settings, Users, Audit Logs, Backup & Sync.
- **Vani Voice AI Assistant:** Floating 88px Voice Orb with 8 states (`idle`, `listening`, `processing`, `speaking`, `success`, `error`, `offline`, `confirming`), Tamil/Hindi/English codemix speech recognition (`saaras:v4`), natural Tamil TTS (`bulbul:v3` speaker `priya`), and **Confirm-Before-Write** safety.
- **OCR Bill Import:** Extract invoice numbers, line items, and totals from supplier images/PDFs (`pytesseract` + `pdfplumber`).
- **Bilingual UI:** English and Tamil (`தமிழ்`) via `i18next`.

## Quick Start (Local Development)

### 1. Backend
```bash
cd grocery-erp
PYTHONPATH=backend python3 scripts/seed.py
PYTHONPATH=backend python3 -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8001
```
API Docs: `http://127.0.0.1:8001/docs`

### 2. Frontend
```bash
cd grocery-erp/frontend
npm install
npm run dev
```
App URL: `http://localhost:5173`

### 3. Docker Compose
```bash
cd grocery-erp
docker compose up --build
```

## Seeded Login Credentials

| Role | Username | Password |
|---|---|---|
| Owner | `owner` | `Owner@2024` |
| Cashier | `cashier` | `Cash@2024` |
