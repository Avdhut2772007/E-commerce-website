from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"


class Settings(BaseSettings):
    database_url: str
    jwt_secret: str
    pepper_key: str = ""
    cors_origins: str = "http://localhost:5173"
    env: str = "development"
    access_token_expire_minutes: int = 60
    auth_cookie_name: str = "admin_access_token"
    cookie_secure: bool = False

    model_config = SettingsConfigDict(
        env_file=ENV_PATH,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def is_production(self) -> bool:
        return self.env.lower() == "production"

    @property
    def effective_cookie_secure(self) -> bool:
        return self.cookie_secure or self.is_production


settings = Settings()
