import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

# =============================
# USER SCHEMAS
# =============================

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, description="Unique username for register/login")
    password: str = Field(..., min_length=6, description="Cryptographic registration password")


class UserResponse(BaseModel):
    id: int
    username: str

    model_config = ConfigDict(from_attributes=True)


# =============================
# AUTHENTICATION SCHEMAS
# =============================

class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: Optional[str] = None


# =============================
# TASK SCHEMAS
# =============================

class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100, description="Core title of the assignment task")
    description: Optional[str] = Field(None, description="Optional extra task detail description")


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    completed: Optional[bool] = None


class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    completed: bool
    created_at: datetime.datetime
    user_id: int

    model_config = ConfigDict(from_attributes=True)


# Paginated output API wrapper schema
class TaskListResponse(BaseModel):
    total: int
    limit: int
    offset: int
    tasks: List[TaskResponse]

    model_config = ConfigDict(from_attributes=True)
