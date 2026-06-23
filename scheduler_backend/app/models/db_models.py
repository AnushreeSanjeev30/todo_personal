from sqlalchemy import (
    Column, Integer, String, Boolean, Float, Text,
    DateTime, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(100), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    is_onboarded = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    profile = relationship("UserProfileDB", back_populates="user", uselist=False)
    system_logs = relationship("SystemLog", back_populates="user")
    schedule_logs = relationship("ScheduleLog", back_populates="user")
    extraction_logs = relationship("ExtractionLog", back_populates="user")


class UserProfileDB(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    # Onboarding answers
    focus_peak_label = Column(String(50), default="Morning")   # display label
    focus_peak_start = Column(Integer, default=8)              # hour (0-23)
    focus_peak_end = Column(Integer, default=11)               # hour (0-23)

    focus_duration_mins = Column(Integer, default=55)          # break cadence

    work_start_hour = Column(Integer, default=7)
    work_end_hour = Column(Integer, default=22)

    # Maps from dropdown answer to multiplier:
    # "I always underestimate" → 1.5, "Fairly accurate" → 1.2, "I overestimate" → 1.0
    estimation_label = Column(String(50), default="Fairly accurate")
    duration_multiplier = Column(Float, default=1.2)

    work_style = Column(String(50), default="Flexible")        # Quiet / Group / Music / Flexible

    # Stored as JSON list e.g. ["study", "health", "work"]
    priority_categories = Column(JSON, default=["study", "health", "work", "personal"])

    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationship
    user = relationship("User", back_populates="profile")


class SystemLog(Base):
    """General event log — auth events, errors, anything system-level."""
    __tablename__ = "system_logs"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String(50), nullable=False, index=True)
    # e.g. "user_signup", "user_login", "login_failed", "error"

    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    # nullable because login_failed may not map to a real user

    payload = Column(JSON, default={})
    # flexible dict: {"ip": "...", "reason": "..."}

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="system_logs")


class ScheduleLog(Base):
    """One row per /schedule/generate call."""
    __tablename__ = "schedule_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    day_label = Column(String(100))
    task_count = Column(Integer)
    focus_score = Column(Integer)
    burnout_risk = Column(String(20))
    solver_ms = Column(Integer)   # how long CP-SAT took in milliseconds
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="schedule_logs")


class ExtractionLog(Base):
    """One row per /tasks/extract call (OpenAI usage tracking)."""
    __tablename__ = "extraction_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    transcript_length = Column(Integer)   # character count
    task_count = Column(Integer)
    openai_ms = Column(Integer)           # round-trip time to OpenAI
    success = Column(Boolean, default=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="extraction_logs")
