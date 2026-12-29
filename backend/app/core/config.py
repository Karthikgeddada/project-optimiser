from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central application configuration (12-factor: env only)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- App ---
    app_name: str = "Project Optimiser API"
    environment: str = "development"
    log_level: str = "INFO"

    # --- CORS / frontend (comma-separated origins) ---
    frontend_url: str = "http://localhost:5173"

    # --- Supabase ---
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    # Only for legacy projects that sign JWTs with a shared secret.
    supabase_jwt_secret: str = ""
    storage_bucket: str = "documents"

    # --- OpenRouter ---
    openrouter_api_key: str = ""
    openrouter_model: str = "meta-llama/llama-3.3-70b-instruct:free"
    openrouter_timeout_seconds: float = 60.0

    # --- Uploads ---
    max_upload_size_mb: int = 10

    # --- Worker ---
    # Analyses stuck in `processing` longer than this are reported as failed.
    stuck_analysis_minutes: int = 20

    @property
    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.frontend_url.split(",") if o.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()
