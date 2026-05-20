from typing import Optional, List
from fastapi import FastAPI, Depends, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import engine, Base, get_db
from . import models, schemas, auth

# Auto-create all SQLite tables on startup
# This handles initial setups for local test drives without manual migrations
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="FastAPI Task Manager",
    description="A professional, micro-structured task manager REST API built as a Python Developer Intern Task.",
    version="1.0.0",
)

# Configure CORS Middleware
# This ensures a decoupled frontend can query the API server seamlessly from remote clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For an assignemnt we allow all; restrict in production!
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Root"])
def read_root():
    """Welcome endpoint confirming server operations."""
    return {
        "status": "healthy",
        "message": "Welcome to the FastAPI Task Manager API!",
        "docs_url": "/docs"
    }


# =====================================================================
# AUTHENTICATION ENDPOINTS (POST /register, POST /login)
# =====================================================================

@app.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=schemas.UserResponse,
    tags=["Authentication"]
)
def register(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    """
    Registers a new system user.
    Hashes the password with high-rounds bcrypt and saves credentials inside SQLite.
    """
    # Verify that the username doesn't already exist in database
    existing_user = db.query(models.User).filter(
        models.User.username == user_data.username
    ).first()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
        
    # Generate bcrypt password hash
    hashed_pwd = auth.get_password_hash(user_data.password)
    
    new_user = models.User(
        username=user_data.username,
        hashed_password=hashed_pwd
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@app.post(
    "/login",
    response_model=schemas.Token,
    tags=["Authentication"]
)
def login(login_credentials: schemas.UserCreate, db: Session = Depends(get_db)):
    """
    User login endpoint.
    Accepts standardized JSON structure containing password credentials.
    Generates and returns an authorized JWT Token (valid for 24 hours).
    """
    user = db.query(models.User).filter(
        models.User.username == login_credentials.username
    ).first()
    
    if not user or not auth.verify_password(login_credentials.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    # Generate access token
    access_token = auth.create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}


# =====================================================================
# TASK MANAGEMENT ENDPOINTS (REST API)
# =====================================================================

@app.post(
    "/tasks",
    response_model=schemas.TaskResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Tasks"]
)
def create_task(
    task_data: schemas.TaskCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Creates a new Task for the logged-in authenticated user.
    """
    new_task = models.Task(
        title=task_data.title,
        description=task_data.description,
        user_id=current_user.id
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)
    return new_task


@app.get(
    "/tasks",
    response_model=schemas.TaskListResponse,
    tags=["Tasks"]
)
def view_all_tasks(
    completed: Optional[bool] = Query(None, description="Filter tasks by completion status"),
    limit: int = Query(10, ge=1, le=100, description="Pagination quantity limit"),
    offset: int = Query(0, ge=0, description="Pagination database record offset"),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Lists tasks owned by the current authenticated user.
    Supports filtering by active status (completed=true/false) and pagination options.
    """
    query = db.query(models.Task).filter(models.Task.user_id == current_user.id)
    
    # Apply filtering if completed parameter is active
    if completed is not None:
        query = query.filter(models.Task.completed == completed)
        
    total_count = query.count()
    
    # Sort tasks so newest tasks appear on top
    query = query.order_by(models.Task.id.desc())
    
    # Apply pagination offsets and limits
    tasks = query.offset(offset).limit(limit).all()
    
    return {
        "total": total_count,
        "limit": limit,
        "offset": offset,
        "tasks": tasks
    }


@app.get(
    "/tasks/{task_id}",
    response_model=schemas.TaskResponse,
    tags=["Tasks"]
)
def view_single_task(
    task_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Fetches details of a specific task.
    Enforces authorization check to confirm that users only read their own tasks.
    """
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )
        
    if task.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: This task belongs to another user"
        )
        
    return task


@app.put(
    "/tasks/{task_id}",
    response_model=schemas.TaskResponse,
    tags=["Tasks"]
)
def update_task(
    task_id: int,
    task_update: schemas.TaskUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Modifies parameters of a specific task (e.g., mark as completed or change title).
    Enforces task ownership constraints.
    """
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )
        
    if task.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You do not have permission to modify this task"
        )
        
    # Update provided fields dynamically
    if task_update.title is not None:
        task.title = task_update.title
    if task_update.description is not None:
        task.description = task_update.description
    if task_update.completed is not None:
        task.completed = task_update.completed
        
    db.commit()
    db.refresh(task)
    return task


@app.delete(
    "/tasks/{task_id}",
    status_code=status.HTTP_200_OK,
    tags=["Tasks"]
)
def delete_task(
    task_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Deletes a specific task.
    Enforces task ownership constraints.
    """
    task = db.query(models.Task).filter(models.Task.id == task_id).first()
    
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found"
        )
        
    if task.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: You do not have permission to delete this task"
        )
        
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully", "id": task_id}
