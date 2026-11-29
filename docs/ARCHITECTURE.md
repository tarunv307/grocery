# Grocery ERP — System Architecture

## Overview
Grocery ERP is a full-stack retail store management and POS platform built with **FastAPI**, **React + TypeScript + Vite**, **PostgreSQL (Supabase)** via **SQLAlchemy + Alembic**, and a **Siri-like Multilingual Voice AI ("Vani")** powered by **Sarvam AI** and **Google Gemini**.

## High-Level Flow

```
React Frontend (Vite + Tailwind + i18next)
  ├── REST API (/api/v1/*) ──▶ FastAPI Backend ──▶ SQLAlchemy ORM ──▶ PostgreSQL (Supabase)
  │                                                                        ▲
  │                                                                   Alembic Migrations
  └── VoiceOrb + Chat Drawer
        ├── Audio (WebM/WAV) ──▶ POST /api/v1/ai/voice_turn
        │     1. Sarvam saaras:v4 (mode=codemix, language_code=unknown) -> Transcript
        │     2. Gemini Flash (10-turn memory + 8 ERP/UI Tools) -> Tool Execution & Reply
        │     3. Sarvam bulbul:v3 (priya / ishita / simran) -> Base64 WAV Audio
        └── Returns { transcript, reply_text, reply_audio_b64, ui_actions, staged_action }
              └── Frontend executes NAVIGATE, CHANGE_LANGUAGE, or vani:open-modal
```

## Security & Data Integrity
- **Password Hashing:** `argon2-cffi` (Argon2id) in `backend/app/core/security.py`.
- **Authentication:** JWT access & refresh tokens (`PyJWT`) with role-based checks (`OWNER`, `MANAGER`, `CASHIER`).
- **Idempotent POS Billing:** `process_sale()` validates stock, decrements inventory atomically, records GST, and updates customer Udhaar ledgers.
- **Destructive AI Gate:** `delete_entity` stages deletions and requires explicit user confirmation before committing.

## Document Processing & Exports
- **OCR Import:** `pytesseract` (images) and `pdfplumber` (PDFs) extract supplier invoice numbers, totals, and line items.
- **PDF Generation:** `reportlab` generates GST thermal/A4 invoices (`/api/v1/sales/{id}/invoice-pdf`) and financial summary reports (`/api/v1/reports/pdf`).
