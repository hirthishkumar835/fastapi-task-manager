import os
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv

# Load key ecosystem environment variables
load_dotenv()

# We specify our database file name
# By default, we use an SQLite database local file named "tasks.db"
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./tasks.db")

# In SQLite, connect_args={"check_same_thread": False} is required
# because FastAPI can handle requests on different threads per request.
connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

# Create the SQLAlchemy database engine
engine = create_engine(DATABASE_URL, connect_args=connect_args)

# Create a sessionmaker to initialize distinct database sessions
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Standard declarative base class for model schemas definition
Base = declarative_base()

# Database Dependency to inject session in API route helpers securely
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
