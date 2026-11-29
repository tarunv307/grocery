"""
Grocery ERP — FastAPI Application Entry Point
Grocery Store Management System with Voice AI (Sarvam), OCR (pytesseract/pdfplumber), PDF Export (reportlab)
"""
import os
from pathlib import Path

# Load .env
env_path = Path(__file__).resolve().parent.parent / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.api.v1.endpoints import api_router

app = FastAPI(
    title="Grocery ERP API",
    description="Complete Grocery Store Management System — Products, POS, Inventory, Purchases, Customers, Voice AI",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

cors_origins = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", f"{settings.FRONTEND_URL},http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": "1.0.0",
        "database": settings.DATABASE_URL.split("///")[0],
        "sarvam_configured": bool(settings.SARVAM_API_KEY and settings.SARVAM_API_KEY != "your_sarvam_api_key_here"),
    }

# Mount built frontend at root (if dist exists)
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
