import os
from datetime import datetime, timedelta
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session
from dotenv import load_dotenv

from .database import get_db
from . import models, schemas

# Initialize system configuration variables
load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY", "super_secret_python_intern_key_2026")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

# Password hashing contexts powered by passlib
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Header bearer authorization extractor
# In OAuth2 standards, FastAPI uses this to locate the token in headers
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login", auto_error=False)


# =============================
# PASSWORD CRYPTOGRAPHY HELPERS
# =============================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies that the entered password matches the stored bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Generates a secure crypted bcrypt password hash."""
    return pwd_context.hash(password)


# =============================
# JWT OPERATIONS
# =============================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Generates a secure signed JSON Web Token (JWT) with user identifier payloads."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> models.User:
    """
    Dependency to validate JWT tokens and yield the authenticated database User object.
    Raises standard 401 Unauthorized exceptions if the token is missing, expired, or invalid.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    if not token:
        raise credentials_exception

    try:
        # Decode the signed JWT web token
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        token_data = schemas.TokenData(username=username)
    except JWTError:
        raise credentials_exception
        
    # Query database for matching user
    user = db.query(models.User).filter(models.User.username == token_data.username).first()
    if user is None:
        raise credentials_exception
        
    return user
