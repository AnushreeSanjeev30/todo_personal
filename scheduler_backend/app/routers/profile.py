from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import get_current_user
from app.models.db_models import User, UserProfileDB
from app.models.schedule import UserProfile

router = APIRouter(prefix="/profile", tags=["profile"])

# --- Onboarding answer → solver value maps -----------------------------------

FOCUS_PEAK_MAP = {
    "Early morning (6–9 AM)":  (6, 9),
    "Morning (8–11 AM)":       (8, 11),
    "Late morning (9–12 PM)":  (9, 12),
    "Afternoon (12–4 PM)":     (12, 16),
    "Evening (5–10 PM)":       (17, 22),
}

ESTIMATION_MAP = {
    "I always underestimate": 1.5,
    "Fairly accurate":        1.2,
    "I overestimate":         1.0,
}

# --- Schemas -----------------------------------------------------------------

class OnboardingRequest(BaseModel):
    focus_peak_label: str           # one of FOCUS_PEAK_MAP keys
    focus_duration_mins: int        # 30 / 45 / 60 / 90
    work_start_hour: int            # 5–12
    work_end_hour: int              # 13–23
    estimation_label: str           # one of ESTIMATION_MAP keys
    work_style: str                 # Quiet / Group study / Music / Flexible
    priority_categories: List[str]  # ["study", "health", "work", "personal"]


class OnboardingResponse(BaseModel):
    message: str
    profile: UserProfile


# --- Helpers -----------------------------------------------------------------

def _profile_to_solver(db_profile: UserProfileDB) -> UserProfile:
    """Convert DB profile row → the UserProfile pydantic model the solver expects."""
    return UserProfile(
        name=db_profile.user.username,
        focus_peak_start=db_profile.focus_peak_start,
        focus_peak_end=db_profile.focus_peak_end,
        avg_focus_mins=db_profile.focus_duration_mins,
        duration_multiplier=db_profile.duration_multiplier,
        work_start_hour=db_profile.work_start_hour,
        work_end_hour=db_profile.work_end_hour,
    )


# --- Endpoints ---------------------------------------------------------------

@router.post("/onboarding", response_model=OnboardingResponse)
async def save_onboarding(
    body: OnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Saves onboarding answers for the first time (or re-saves from Settings).
    Translates dropdown selections into solver-ready numeric values.
    """
    if body.focus_peak_label not in FOCUS_PEAK_MAP:
        raise HTTPException(400, f"Invalid focus peak: {body.focus_peak_label}")
    if body.estimation_label not in ESTIMATION_MAP:
        raise HTTPException(400, f"Invalid estimation label: {body.estimation_label}")

    peak_start, peak_end = FOCUS_PEAK_MAP[body.focus_peak_label]
    multiplier = ESTIMATION_MAP[body.estimation_label]

    # Upsert — create if first time, update if revisiting settings
    db_profile = db.query(UserProfileDB).filter(
        UserProfileDB.user_id == current_user.id
    ).first()

    if db_profile is None:
        db_profile = UserProfileDB(user_id=current_user.id)
        db.add(db_profile)

    db_profile.focus_peak_label    = body.focus_peak_label
    db_profile.focus_peak_start    = peak_start
    db_profile.focus_peak_end      = peak_end
    db_profile.focus_duration_mins = body.focus_duration_mins
    db_profile.work_start_hour     = body.work_start_hour
    db_profile.work_end_hour       = body.work_end_hour
    db_profile.estimation_label    = body.estimation_label
    db_profile.duration_multiplier = multiplier
    db_profile.work_style          = body.work_style
    db_profile.priority_categories = body.priority_categories

    # Mark user as onboarded
    current_user.is_onboarded = True

    db.commit()
    db.refresh(db_profile)

    return OnboardingResponse(
        message="Profile saved",
        profile=_profile_to_solver(db_profile),
    )


@router.get("/", response_model=UserProfile)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Returns the current user's solver-ready profile."""
    db_profile = db.query(UserProfileDB).filter(
        UserProfileDB.user_id == current_user.id
    ).first()

    if db_profile is None:
        raise HTTPException(
            status_code=404,
            detail="Profile not found. Complete onboarding first.",
        )

    return _profile_to_solver(db_profile)


@router.get("/onboarding-data")
async def get_onboarding_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns the raw onboarding answers (labels, not solver values)
    so the Settings page can pre-fill dropdowns with the user's current choices.
    """
    db_profile = db.query(UserProfileDB).filter(
        UserProfileDB.user_id == current_user.id
    ).first()

    if db_profile is None:
        return {}  # not onboarded yet, frontend will show empty form

    return {
        "focus_peak_label":      db_profile.focus_peak_label,
        "focus_duration_mins":   db_profile.focus_duration_mins,
        "work_start_hour":       db_profile.work_start_hour,
        "work_end_hour":         db_profile.work_end_hour,
        "estimation_label":      db_profile.estimation_label,
        "work_style":            db_profile.work_style,
        "priority_categories":   db_profile.priority_categories,
    }
