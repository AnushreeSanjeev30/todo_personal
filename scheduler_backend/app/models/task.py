from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


class TaskCategory(str, Enum):
    study = "study"
    project = "project"
    health = "health"
    fixed = "fixed"
    break_ = "break"
    plan = "plan"


class TaskPriority(str, Enum):
    critical = "critical"
    high = "high"
    medium = "medium"
    low = "low"


class TaskColor(str, Enum):
    purple = "purple"
    teal = "teal"
    amber = "amber"
    muted = "muted"


# --- Input models (what the client sends) ---

class RawTaskInput(BaseModel):
    """A task as extracted by GPT-4o from voice/text input."""
    title: str
    category: TaskCategory
    priority: TaskPriority
    estimated_mins: int = Field(..., ge=5, le=480)
    fixed_start_hour: Optional[int] = Field(None, ge=0, le=23)
    fixed_start_min: Optional[int] = Field(None, ge=0, le=59)
    tags: list[str] = []
    icon: Optional[str] = None
    deadline_today: bool = False


class ExtractionRequest(BaseModel):
    """Sent to /tasks/extract — raw transcript from voice or text input."""
    transcript: str = Field(..., min_length=3, max_length=2000)
    input_type: str = Field("text", pattern="^(text|voice)$")
    current_time: Optional[str] = None  # ISO string, e.g. "2026-06-20T09:30:00" — helps GPT resolve "tomorrow", "in 2 hours" etc.


# --- Output models (what the API returns) ---

class ScheduledTask(BaseModel):
    """A task with a confirmed time slot after CP-SAT optimization."""
    id: int
    title: str
    category: TaskCategory
    priority: TaskPriority
    start_hour: int
    start_min: int
    end_hour: int
    end_min: int
    color: TaskColor
    estimated_mins: int
    ai_note: Optional[str] = None
    icon: Optional[str] = None
    tags: list[str] = []


class ExtractionResponse(BaseModel):
    """Response from /tasks/extract."""
    tasks: list[RawTaskInput]
    task_count: int
    transcript: str
