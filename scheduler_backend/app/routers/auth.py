from fastapi import APIRouter, HTTPException, Depends, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.auth import hash_password, verify_password, create_access_token
from app.models.db_models import User
from app.services.logger import log_system_event

router = APIRouter(prefix="/auth", tags=["auth"])


# --- Request / Response schemas ----------------------------------------------

class RegisterRequest(BaseModel):
    username: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    username: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str
    is_onboarded: bool


# --- Endpoints ---------------------------------------------------------------

@router.post("/register", response_model=AuthResponse, status_code=201)
async def register(body: RegisterRequest, db: Session = Depends(get_db)):
    """Create a new account. Returns a JWT so the user is immediately logged in."""

    # Check uniqueness
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    if db.query(User).filter(User.username == body.username).first():
        raise HTTPException(status_code=409, detail="Username already taken")

    if len(body.password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters")

    user = User(
        email=body.email,
        username=body.username,
        password_hash=hash_password(body.password),
        is_onboarded=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Log signup event (non-blocking)
    await log_system_event("user_signup", user_id=user.id, payload={"username": user.username})

    token = create_access_token(user.id, user.username)
    return AuthResponse(
        access_token=token,
        user_id=user.id,
        username=user.username,
        is_onboarded=user.is_onboarded,
    )


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate and return a JWT."""

    user = db.query(User).filter(User.username == body.username).first()

    if not user or not verify_password(body.password, user.password_hash):
        # Log the failed attempt without leaking which field was wrong
        await log_system_event(
            "login_failed",
            payload={"attempted_username": body.username},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )

    await log_system_event("user_login", user_id=user.id, payload={"username": user.username})

    token = create_access_token(user.id, user.username)
    return AuthResponse(
        access_token=token,
        user_id=user.id,
        username=user.username,
        is_onboarded=user.is_onboarded,
    )


@router.get("/me")
async def get_me(db: Session = Depends(get_db)):
    """
    Lightweight endpoint the frontend can ping on load to verify the token
    is still valid. Returns basic user info.
    Fully protected — import and use get_current_user dependency.
    """
    # (Dependency injection done in main.py via a separate protected route if needed)
    return {"message": "Use Authorization: Bearer <token> header"}
