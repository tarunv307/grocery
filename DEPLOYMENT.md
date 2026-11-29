# Grocery ERP — Cloud Deployment Guide

Deploy **Grocery ERP** using **Supabase** (PostgreSQL), **Render** (FastAPI Backend via Dockerfile), and **Vercel** (React Frontend).

---

## 1. Supabase (PostgreSQL Database)

1. Sign in to [Supabase](https://supabase.com) and open your project.
2. Go to **Project Settings → Database → Connection string**.
3. Copy the **Transaction Pooler** (or Session Pooler) URI (port `6543` or `5432`), e.g.:
   ```
   postgresql+psycopg2://postgres.<project-ref>:<url-encoded-password>@aws-1-ap-south-1.pooler.supabase.com:6543/postgres
   ```
   *(Replace `@` in your password with `%40`, and keep the `+psycopg2` driver prefix for SQLAlchemy.)*
4. Run initial schema migrations and seed data from your local machine if deploying to an empty database:
   ```bash
   cd grocery-erp/backend
   DATABASE_URL="postgresql+psycopg2://..." alembic upgrade head
   cd ..
   DATABASE_URL="postgresql+psycopg2://..." PYTHONPATH=backend python3 scripts/seed.py
   ```

---

## 2. Render (FastAPI Backend via Dockerfile)

1. Push the `grocery-erp/` repository to GitHub.
2. In [Render](https://render.com), click **New + → Web Service** and connect your GitHub repository.
3. Configure the service:
   - **Root Directory:** `grocery-erp/backend`
   - **Runtime / Environment:** `Docker` (uses `grocery-erp/backend/Dockerfile`, which runs `alembic upgrade head && uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}`)
4. Add **Environment Variables** in Render:
   - `DATABASE_URL`: Your Supabase `postgresql+psycopg2://...` URI
   - `SARVAM_API_KEY`: Your Sarvam AI API key
   - `GEMINI_API_KEY`: Your Google Gemini API key
   - `GEMINI_MODEL`: `gemini-3.5-flash`
   - `GROQ_API_KEY`: Your Groq API key (Tier 2 fallback)
   - `JWT_SECRET_KEY`: A strong random 32+ character secret
   - `FRONTEND_URL`: Your Vercel production URL (e.g. `https://grocery-erp.vercel.app`)
5. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"healthy"}`.

---

## 3. Vercel (React + Vite Frontend)

1. In [Vercel](https://vercel.com), click **Add New → Project** and import your GitHub repository.
2. Configure **Build & Development Settings**:
   - **Root Directory:** `grocery-erp/frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variable** in Vercel:
   - `VITE_API_URL`: `https://<your-render-service>.onrender.com` *(no trailing slash)*
4. `frontend/vercel.json` is already configured to rewrite all routes to `/index.html` for React Router SPA navigation.
5. Deploy and open your Vercel URL (`https://<your-app>.vercel.app`). Log in with `owner` / `Owner@2024` (and change the default password after first login).
