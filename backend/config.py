import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "change-this-long-secret-key-in-production-please")
    DATABASE_PATH = os.environ.get("DATABASE_PATH", str(BASE_DIR / "rental.db"))
    JWT_EXPIRES_HOURS = int(os.environ.get("JWT_EXPIRES_HOURS", "12"))
    PORT = int(os.environ.get("PORT", "5000"))
