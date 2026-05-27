import logging
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from database import engine, Base
import models  # noqa: F401 — registers all SQLAlchemy models before create_all

logger = logging.getLogger("fuelpt.main")
settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.
    Handles startup configuration, creating tables if they don't exist yet (for dev).
    In prod, Alembic migrations should be used instead of Base.metadata.create_all.
    """
    logger.info("Initializing application startup...")
    # Conditionally create tables directly for local dev prototyping.
    if settings.APP_ENV == "development":
        async with engine.begin() as conn:
            # await conn.run_sync(Base.metadata.drop_all)
            await conn.run_sync(Base.metadata.create_all)
            logger.info("Database tables verified/created.")
    
    yield
    
    logger.info("Application shutting down...")
    await engine.dispose()

app = FastAPI(
    title="FuelPT Backend",
    version="1.0.0",
    description="Backend API for FuelPT - Nutritional Tracking and AI Coach app.",
    lifespan=lifespan
)

# Setup CORS based on environment
origins = ["*"] if settings.APP_ENV == "development" else [
    "http://localhost",
    "http://127.0.0.1",
    # Add explicit production IPs or domains here
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def log_requests(request: Request, call_next):
    """
    Middleware to log request details and timing.
    """
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    logger.info(
        f"{request.method} {request.url.path} "
        f"completed in {process_time:.4f}s with status {response.status_code}"
    )
    return response

@app.get("/health", tags=["System"])
async def health_check():
    """System health check endpoint."""
    return {"status": "ok", "version": "1.0.0"}

from routers import auth, user, foods, meals, dashboard, progress, ai, coach, healthkit, sleep
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Autenticação"])
app.include_router(user.router, prefix="/api/v1/user", tags=["Utilizador"])
app.include_router(foods.router, prefix="/api/v1/foods", tags=["Alimentos"])
app.include_router(meals.router, prefix="/api/v1/meals", tags=["Refeições"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])
app.include_router(progress.router, prefix="/api/v1/progress", tags=["Progresso"])
app.include_router(healthkit.router, prefix="/api/v1/healthkit", tags=["HealthKit"])
app.include_router(sleep.router, prefix="/api/v1/sleep", tags=["Sono"])
app.include_router(ai.router)
app.include_router(coach.router)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception on {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again later."}
    )
