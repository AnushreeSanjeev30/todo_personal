import time
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session

from app.models.schedule import ScheduleRequest, ScheduleResponse, ScheduleStats
from app.models.task import RawTaskInput, TaskCategory
from app.models.db_models import User, UserProfileDB
from app.services.solver import solve_schedule
from app.core.database import get_db
from app.core.auth import get_current_user
from app.services.logger import log_schedule, log_system_event
from datetime import date

router = APIRouter(prefix="/schedule", tags=["schedule"])

# In-memory cache per user_id — replaced by DB persistence later
_schedule_cache: dict = {}


def _build_stats(tasks, total_mins: int) -> list[ScheduleStats]:
    work_tasks = [t for t in tasks if t.category != TaskCategory.break_]
    critical_count = sum(1 for t in work_tasks if t.priority.value == "critical")
    burnout = "low"
    if total_mins > 8 * 60:
        burnout = "high"
    elif total_mins > 6 * 60:
        burnout = "medium"
    return [
        ScheduleStats(label="Scheduled", value=f"{total_mins // 60}h {total_mins % 60}m"),
        ScheduleStats(label="Tasks", value=f"0 / {len(work_tasks)}", delta="done", positive=True),
        ScheduleStats(label="Critical", value=str(critical_count)),
        ScheduleStats(label="Burnout risk", value=burnout.capitalize(), positive=(burnout == "low")),
    ]


@router.post("/generate", response_model=ScheduleResponse)
async def generate_schedule(
    body: ScheduleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Load profile from DB, fall back to request body if provided
    db_profile = db.query(UserProfileDB).filter(
        UserProfileDB.user_id == current_user.id
    ).first()

    if db_profile is not None:
        from app.models.schedule import UserProfile
        profile = UserProfile(
            name=current_user.username,
            focus_peak_start=db_profile.focus_peak_start,
            focus_peak_end=db_profile.focus_peak_end,
            avg_focus_mins=db_profile.focus_duration_mins,
            duration_multiplier=db_profile.duration_multiplier,
            work_start_hour=db_profile.work_start_hour,
            work_end_hour=db_profile.work_end_hour,
        )
    else:
        profile = body.profile

    try:
        raw_tasks = [RawTaskInput(**t) for t in body.tasks]
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Invalid task data: {e}")

    if not raw_tasks:
        raise HTTPException(status_code=422, detail="No tasks provided")

    # Time the solver
    t0 = time.perf_counter()
    try:
        scheduled_tasks = solve_schedule(raw_tasks, profile)
    except ValueError as e:
        await log_system_event("error", user_id=current_user.id, payload={"error": str(e), "stage": "solver"})
        raise HTTPException(status_code=409, detail=str(e))
    solver_ms = int((time.perf_counter() - t0) * 1000)

    today = date.today()
    day_label = body.day_label or today.strftime("%A, %B %d")
    total_mins = sum(t.estimated_mins for t in scheduled_tasks if t.category != TaskCategory.break_)
    near_peak = sum(1 for t in scheduled_tasks if t.ai_note and "peak" in t.ai_note.lower())
    focus_score = min(100, 50 + near_peak * 10)
    burnout_risk = "low"
    if total_mins > 8 * 60:
        burnout_risk = "high"
    elif total_mins > 6 * 60:
        burnout_risk = "medium"

    response = ScheduleResponse(
        day_label=day_label,
        tasks=scheduled_tasks,
        stats=_build_stats(scheduled_tasks, total_mins),
        total_scheduled_mins=total_mins,
        focus_score=focus_score,
        burnout_risk=burnout_risk,
    )

    # Cache + log (non-blocking)
    _schedule_cache[current_user.id] = response
    await log_schedule(
        user_id=current_user.id,
        day_label=day_label,
        task_count=len([t for t in scheduled_tasks if t.category != TaskCategory.break_]),
        focus_score=focus_score,
        burnout_risk=burnout_risk,
        solver_ms=solver_ms,
    )

    return response


@router.get("/today", response_model=ScheduleResponse)
async def get_today_schedule(
    current_user: User = Depends(get_current_user),
):
    cached = _schedule_cache.get(current_user.id)
    if cached is None:
        raise HTTPException(status_code=404, detail="No schedule generated yet today.")
    return cached
