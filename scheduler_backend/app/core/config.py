from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "ScheduleAI API"
    app_version: str = "0.2.0"
    debug: bool = True

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"  # best free-tier model for JSON tasks

    # PostgreSQL — set in .env
    database_url: str = "postgresql://postgres:password@localhost:5432/scheduleai"

    # JWT — set a long random string in .env
    jwt_secret_key: str = "change-this-to-a-long-random-secret"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7  # 7 days

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
