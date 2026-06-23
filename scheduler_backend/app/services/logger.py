"""
Async-friendly logger for all system events.
Every function is fire-and-forget — wrap calls in asyncio.create_task()
so they never block request handlers.
"""

import asyncio
from typing import Optional
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.models.db_models import SystemLog, ScheduleLog, ExtractionLog


def _get_db() -> Session:
    return SessionLocal()


# --- Internal sync writers (run in thread pool) ------------------------------

def _write_system_log(event_type: str, user_id: Optional[int], payload: dict):
    db = _get_db()
    try:
        log = SystemLog(event_type=event_type, user_id=user_id, payload=payload)
        db.add(log)
        db.commit()
    except Exception as e:
        print(f"[Logger] system_log write failed: {e}")
    finally:
        db.close()


def _write_schedule_log(
    user_id: int, day_label: str, task_count: int,
    focus_score: int, burnout_risk: str, solver_ms: int
):
    db = _get_db()
    try:
        log = ScheduleLog(
            user_id=user_id, day_label=day_label,
            task_count=task_count, focus_score=focus_score,
            burnout_risk=burnout_risk, solver_ms=solver_ms,
        )
        db.add(log)
        db.commit()
    except Exception as e:
        print(f"[Logger] schedule_log write failed: {e}")
    finally:
        db.close()


def _write_extraction_log(
    user_id: int, transcript_length: int, task_count: int,
    openai_ms: int, success: bool, error_message: Optional[str] = None
):
    db = _get_db()
    try:
        log = ExtractionLog(
            user_id=user_id, transcript_length=transcript_length,
            task_count=task_count, openai_ms=openai_ms,
            success=success, error_message=error_message,
        )
        db.add(log)
        db.commit()
    except Exception as e:
        print(f"[Logger] extraction_log write failed: {e}")
    finally:
        db.close()


# --- Public async API --------------------------------------------------------

async def log_system_event(
    event_type: str,
    user_id: Optional[int] = None,
    payload: Optional[dict] = None,
):
    """
    Log a system event asynchronously.
    event_type examples: "user_signup", "user_login", "login_failed", "error"
    """
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(
        None, _write_system_log, event_type, user_id, payload or {}
    )


async def log_schedule(
    user_id: int, day_label: str, task_count: int,
    focus_score: int, burnout_risk: str, solver_ms: int,
):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(
        None, _write_schedule_log,
        user_id, day_label, task_count, focus_score, burnout_risk, solver_ms,
    )


async def log_extraction(
    user_id: int, transcript_length: int, task_count: int,
    openai_ms: int, success: bool, error_message: Optional[str] = None,
):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(
        None, _write_extraction_log,
        user_id, transcript_length, task_count, openai_ms, success, error_message,
    )
