import logging
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

# Setup basic logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

class Settings(BaseSettings):
    """
    Application settings, loaded from environment variables or .env file.
    Singleton pattern achieved through lru_cache in get_settings().
    """
    APP_ENV: str = "development"
    SECRET_KEY: str = "YOUR_SUPER_SECRET_KEY_CHANGE_IN_PRODUCTION"
    DATABASE_URL: str = "sqlite+aiosqlite:///./fuelpt.db"
    
    # Ollama AI Configuration
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_VISION_MODEL: str = "llava"
    OLLAMA_CHAT_MODEL: str = "llama3"
    OLLAMA_TIMEOUT_SECONDS: int = 60
    
    # Anthropic/Claude fallback
    ANTHROPIC_API_KEY: str | None = None
    CLAUDE_FALLBACK_ENABLED: bool = False

    # USDA FoodData Central (free, DEMO_KEY works for dev)
    USDA_API_KEY: str = "DEMO_KEY"
    
    # JWT Auth Configuration
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 43200  # 30 days

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

@lru_cache()
def get_settings() -> Settings:
    """Returns a cached instance of Settings."""
    logger.info("Loading config settings from the environment...")
    return Settings()
