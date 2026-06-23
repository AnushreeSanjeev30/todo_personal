from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import create_tables
from app.routers import tasks, schedule, profile, auth

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-powered personal scheduler — task extraction + CP-SAT optimization",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(tasks.router)
app.include_router(schedule.router)
app.include_router(profile.router)


@app.on_event("startup")
async def on_startup():
    """Create all DB tables on first run if they don't exist."""
    create_tables()
    print("[ScheduleAI] Database tables ready.")


@app.get("/")
async def root():
    return {"app": settings.app_name, "version": settings.app_version, "docs": "/docs"}


@app.get("/health")
async def health():
    return {"status": "ok"}
