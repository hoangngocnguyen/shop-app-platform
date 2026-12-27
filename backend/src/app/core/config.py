from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _find_backend_dir() -> Path:
    base_dir = Path(__file__).resolve().parent
    while base_dir.name != "backend" and base_dir != base_dir.parent:
        base_dir = base_dir.parent
    return base_dir if base_dir.name == "backend" else Path.cwd()


BACKEND_DIR = _find_backend_dir()
ENV_LOCAL_PATH = BACKEND_DIR / ".env.local"
ENV_DEFAULT_PATH = BACKEND_DIR / ".env"
ENV_FILE_PATH = ENV_LOCAL_PATH if ENV_LOCAL_PATH.exists() else ENV_DEFAULT_PATH


class Settings(BaseSettings):
    PROJECT_NAME: str = "Shop App Backend"
    DEBUG: bool = False
    PORT: int = 8000

    DATABASE_URL: str = Field(default="")
    SECRET_KEY: str = Field(default="")
    SUPABASE_URL: str = Field(default="")

    CLOUDINARY_CLOUD_NAME: str = Field(default="")
    CLOUDINARY_API_KEY: str = Field(default="")
    CLOUDINARY_API_SECRET: str = Field(default="")

    VNP_TMN_CODE: str = Field(default="")
    VNP_HASH_SECRET: str = Field(default="")
    VNP_URL: str = Field(default="")
    VNP_RETURN_URL: str = Field(default="")
    VNP_IPN_URL: str = Field(default="")

    # AI Chat Assistant (Google Gemini API)
    GEMINI_API_KEY: str = Field(default="")
    GEMINI_MODEL: str = Field(default="gemini-3.5-flash-lite")
    GEMINI_EMBEDDING_MODEL: str = Field(default="gemini-embedding-001")
    GEMINI_TIMEOUT_SECONDS: float = Field(default=30.0)

    # Email SMTP (Gmail)
    SMTP_HOST: str = Field(default="smtp.gmail.com")
    SMTP_PORT: int = Field(default=587)
    SMTP_USER: str = Field(default="")
    SMTP_PASSWORD: str = Field(default="")
    SMTP_FROM_NAME: str = Field(default="Shop4U")
    SMTP_FROM_EMAIL: str = Field(default="")
    SMTP_TLS: bool = Field(default=True)

    @property
    def email_brand_name(self) -> str:
        return self.SMTP_FROM_NAME.strip() or str(
            type(self).model_fields["SMTP_FROM_NAME"].default
        )

    # Frontend Application & CORS
    FRONTEND_URL: str = Field(default="http://localhost:3000")
    CORS_ORIGINS: str = Field(default="")

    @property
    def cors_origin_list(self) -> list[str]:
        origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
        candidates = [self.FRONTEND_URL, *self.CORS_ORIGINS.split(",")]
        for raw in candidates:
            cleaned = raw.strip().rstrip("/")
            if cleaned and cleaned not in origins:
                origins.append(cleaned)
        return origins

    # Redis & Flash Sale
    REDIS_URL: str = Field(default="redis://localhost:6379/0")
    FLASH_SALE_PAYMENT_TIMEOUT_MINUTES: int = Field(default=15)

    # Supabase Admin API
    SUPABASE_SERVICE_ROLE_KEY: str = Field(default="")

    # SePay VietQR
    SEPAY_BANK_CODE: str = Field(default="")
    SEPAY_ACCOUNT_NUMBER: str = Field(default="")
    SEPAY_ACCOUNT_NAME: str = Field(default="")
    SEPAY_API_KEY: str = Field(default="")
    SEPAY_QR_TEMPLATE: str = Field(default="compact")
    SEPAY_TRANSFER_PREFIX: str = Field(default="SEVQR")
    SEPAY_QR_EXPIRE_MINUTES: int = Field(default=5)

    @property
    def JWKS_URL(self) -> str:
        return f"{self.SUPABASE_URL}/auth/v1/.well-known/jwks.json"

    model_config = SettingsConfigDict(
        env_file=ENV_FILE_PATH,
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
