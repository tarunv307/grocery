import os
from pathlib import Path
from pydantic_settings import BaseSettings

# Walk up from backend/app/core/ to grocery-erp/
ROOT_DIR = Path(__file__).resolve().parent.parent.parent.parent  # grocery-erp/

class Settings(BaseSettings):
    APP_NAME: str = "Grocery ERP"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    PORT: int = 8000
    FRONTEND_URL: str = "http://localhost:5173"

    DATABASE_URL: str = "sqlite:///./grocery_erp.db"

    JWT_SECRET_KEY: str = "grocery-erp-super-secret-secure-jwt-key-for-retail"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    SARVAM_API_KEY: str = "sk_pnr87x1z_mKrBFiqB9CtDSc07Fi87z3wP"
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash"
    GROQ_API_KEY: str = ""

    DEFAULT_CURRENCY: str = "INR"
    TIMEZONE: str = "Asia/Kolkata"
    DEFAULT_STORE_NAME: str = "Anna Kirana & Supermarket"
    DEFAULT_STORE_ADDRESS: str = "124, Gandhi Road, Chennai, Tamil Nadu - 600001"
    DEFAULT_STORE_GSTIN: str = "33AAAAA0000A1Z5"

    model_config = {
        "env_file": str(ROOT_DIR / ".env"),
        "env_file_encoding": "utf-8",
        "extra": "allow",
    }

settings = Settings()
