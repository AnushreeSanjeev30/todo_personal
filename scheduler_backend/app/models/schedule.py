from pydantic import BaseModel, Field
from typing import Optional
from .task import ScheduledTask


# --- User profile ---

class UserProfile(BaseModel):
    """
    Represents the user's productivity profile.
    Used by the CP-SAT solver as constraints.
    """
    name: str = "User"
    focus_peak_start: int = Field(8, ge=0, le=23)   # Hour (24h), e.g. 8 = 8 AM
    focus_peak_end: int = Field(11, ge=0, le=23)     # Hour (24h), e.g. 11 = 11 AM
    avg_focus_mins: int = Field(55, ge=10, le=180)   # Average focus span before a break
    duration_multiplier: float = Field(1.4, ge=1.0, le=3.0)  # Task time buffer factor
    work_start_hour: int = Field(7, ge=4, le=12)     # Earliest task can be scheduled
    work_end_hour: int = Field(22, ge=16, le=24)     # Latest task can end


# --- Schedule request / response ---

class ScheduleRequest(BaseModel):
    """Sent to /schedule/generate — tasks + user profile."""
    tasks: list[dict]           # list of RawTaskInput dicts
    profile: UserProfile
    day_label: Optional[str] = None  # e.g. "Tuesday, June 16"


class ScheduleStats(BaseModel):
    label: str
    value: str
    delta: Optional[str] = None
    positive: Optional[bool] = None


class ScheduleResponse(BaseModel):
    """Full day schedule returned by /schedule/generate."""
    day_label: str
    tasks: list[ScheduledTask]
    stats: list[ScheduleStats]
    total_scheduled_mins: int
    focus_score: int = Field(..., ge=0, le=100)
    burnout_risk: str  # "low" | "medium" | "high"
