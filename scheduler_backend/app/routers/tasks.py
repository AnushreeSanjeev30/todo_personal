import time
from fastapi import APIRouter, HTTPException, Depends

from app.models.task import ExtractionRequest, ExtractionResponse, TaskCategory, TaskPriority
from app.models.db_models import User
from app.services.extractor import extract_tasks_from_transcript
from app.core.auth import get_current_user
from app.services.logger import log_extraction, log_system_event

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.post("/extract", response_model=ExtractionResponse)
async def extract_tasks(
    body: ExtractionRequest,
    current_user: User = Depends(get_current_user),
):
    t0 = time.perf_counter()
    try:
        tasks = await extract_tasks_from_transcript(
            transcript=body.transcript,
            current_time=body.current_time,
        )
        openai_ms = int((time.perf_counter() - t0) * 1000)
        await log_extraction(
            user_id=current_user.id,
            transcript_length=len(body.transcript),
            task_count=len(tasks),
            openai_ms=openai_ms,
            success=True,
        )
    except ValueError as e:
        openai_ms = int((time.perf_counter() - t0) * 1000)
        await log_extraction(
            user_id=current_user.id,
            transcript_length=len(body.transcript),
            task_count=0,
            openai_ms=openai_ms,
            success=False,
            error_message=str(e),
        )
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        openai_ms = int((time.perf_counter() - t0) * 1000)
        await log_extraction(
            user_id=current_user.id,
            transcript_length=len(body.transcript),
            task_count=0,
            openai_ms=openai_ms,
            success=False,
            error_message=str(e),
        )
        await log_system_event("error", user_id=current_user.id, payload={"stage": "extraction", "error": str(e)})
        raise HTTPException(status_code=500, detail=f"Extraction failed: {e}")

    return ExtractionResponse(tasks=tasks, task_count=len(tasks), transcript=body.transcript)


@router.get("/categories")
async def get_categories():
    return {"categories": [c.value for c in TaskCategory]}


@router.get("/priorities")
async def get_priorities():
    return {"priorities": [p.value for p in TaskPriority]}
