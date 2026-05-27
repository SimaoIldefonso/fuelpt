import uuid
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt as _bcrypt

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from jose import JWTError, jwt
from pydantic import BaseModel

from database import get_db
from config import get_settings
from models.user import User, UserPreferences

logger = logging.getLogger(__name__)
settings = get_settings()

router = APIRouter()


# ── Pydantic schemas (local to auth, no circular imports) ─────────────────────

class SetupRequest(BaseModel):
    name: str
    pin: str


class LoginRequest(BaseModel):
    pin: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user_id: str
    name: str


# ── JWT helpers ───────────────────────────────────────────────────────────────

def _create_access_token(user_id: uuid.UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": str(user_id), "exp": expire},
        settings.SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def _hash_pin(pin: str) -> str:
    return _bcrypt.hashpw(pin.encode(), _bcrypt.gensalt()).decode()


def _verify_pin(plain: str, hashed: str) -> bool:
    return _bcrypt.checkpw(plain.encode(), hashed.encode())


# ── Dependency: get_current_user ──────────────────────────────────────────────

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    def _unauthorized(detail: str) -> HTTPException:
        return HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not credentials:
        raise _unauthorized("Token em falta")

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        user_id: str = payload.get("sub")
        if not user_id:
            raise _unauthorized("Token inválido")
    except JWTError:
        raise _unauthorized("Token inválido ou expirado")

    result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise _unauthorized("Utilizador não encontrado")

    return user


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/setup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def setup_user(body: SetupRequest, db: AsyncSession = Depends(get_db)):
    """First-time setup — creates the single local user. Returns 409 if a user already exists."""
    existing = await db.execute(select(User).limit(1))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Utilizador já existe. Usa /auth/login.",
        )

    user = User(
        name=body.name,
        pin_hash=_hash_pin(body.pin),
    )
    db.add(user)
    await db.flush()  # get the UUID before committing

    prefs = UserPreferences(user_id=user.id)
    db.add(prefs)
    await db.commit()
    await db.refresh(user)

    token = _create_access_token(user.id)
    logger.info(f"Novo utilizador criado: {user.name} ({user.id})")
    return TokenResponse(access_token=token, token_type="bearer", user_id=str(user.id), name=user.name)


@router.post("/login", response_model=TokenResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Login with PIN. For single-user local install."""
    result = await db.execute(select(User).limit(1))
    user = result.scalar_one_or_none()

    if not user or not _verify_pin(body.pin, user.pin_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="PIN incorreto",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = _create_access_token(user.id)
    return TokenResponse(access_token=token, token_type="bearer", user_id=str(user.id), name=user.name)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(current_user: User = Depends(get_current_user)):
    """Renew JWT token."""
    token = _create_access_token(current_user.id)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user_id=str(current_user.id),
        name=current_user.name,
    )


class ChangePinRequest(BaseModel):
    current_pin: str
    new_pin: str


@router.post("/change-pin", status_code=200)
async def change_pin(
    body: ChangePinRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Change the user's PIN after verifying the current one."""
    if not _verify_pin(body.current_pin, current_user.pin_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="PIN atual incorreto")
    if len(body.new_pin) < 4:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="PIN deve ter pelo menos 4 dígitos")
    current_user.pin_hash = _hash_pin(body.new_pin)
    await db.commit()
    return {"detail": "PIN alterado com sucesso"}
