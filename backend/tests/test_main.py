import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app

# Create in-memory SQLite database connection specifically for sandbox testing
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


# Override database Dependency in FastAPI to point to sandbox DB during test scenarios
def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db

# Creating test client
client = TestClient(app)


@pytest.fixture(autouse=True)
def run_around_tests():
    """Fixture to build tables before each test and drop them afterward."""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


# =====================================================================
# AUTHENTICATION TESTS
# =====================================================================

def test_register_user_success():
    """Ensure we can register a new username successfully."""
    response = client.post(
        "/register",
        json={"username": "intern_tester", "password": "securepassword123"}
    )
    assert response.status_code == 201
    assert "id" in response.json()
    assert response.json()["username"] == "intern_tester"


def test_register_duplicate_username_fails():
    """Ensure duplicate usernames are rejected with a 400 Bad Request."""
    client.post(
        "/register",
        json={"username": "intern_tester", "password": "securepassword123"}
    )
    response = client.post(
        "/register",
        json={"username": "intern_tester", "password": "anotherpassword"}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Username already registered"


def test_login_user_success():
    """Ensure active users can log in and retrieve JWT Authorization Bearer tokens."""
    client.post(
        "/register",
        json={"username": "login_tester", "password": "mypassword"}
    )
    response = client.post(
        "/login",
        json={"username": "login_tester", "password": "mypassword"}
    )
    assert response.status_code == 200
    assert "access_token" in response.json()
    assert response.json()["token_type"] == "bearer"


def test_login_user_invalid_credentials_fails():
    """Ensure incorrect password logins are properly rejected with 401 Unauthorized."""
    client.post(
        "/register",
        json={"username": "login_tester", "password": "mypassword"}
    )
    response = client.post(
        "/login",
        json={"username": "login_tester", "password": "wrongpassword"}
    )
    assert response.status_code == 401
    assert "access_token" not in response.json()


# =====================================================================
# TASK MANAGEMENT TESTS
# =====================================================================

def test_task_operations_flow():
    """
    Complete integration test asserting:
    1. Create task
    2. Retrieve tasks
    3. Update completion state
    4. Guard task access against other system users
    5. Delete task
    """
    # 1. Setup User A
    client.post(
        "/register",
        json={"username": "user_a", "password": "passwordA"}
    )
    login_response = client.post(
        "/login",
        json={"username": "user_a", "password": "passwordA"}
    )
    token_a = login_response.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # 2. Setup User B
    client.post(
        "/register",
        json={"username": "user_b", "password": "passwordB"}
    )
    login_response_b = client.post(
        "/login",
        json={"username": "user_b", "password": "passwordB"}
    )
    token_b = login_response_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 3. User A creates a task
    create_response = client.post(
        "/tasks",
        json={"title": "Finish Intern Task", "description": "Write fastApi backend code"},
        headers=headers_a
    )
    assert create_response.status_code == 201
    task_id = create_response.json()["id"]
    assert create_response.json()["title"] == "Finish Intern Task"
    assert create_response.json()["completed"] is False

    # 4. User A fetches their task list
    get_response = client.post("/register", json={"username": "diff_user", "password": "password"}) # dummy to make sure auth works
    get_response = client.get("/tasks", headers=headers_a)
    assert get_response.status_code == 200
    assert get_response.json()["total"] == 1
    assert get_response.json()["tasks"][0]["id"] == task_id

    # 5. User B attempts to access User A's task (Should be forbidden 403)
    forbidden_get = client.get(f"/tasks/{task_id}", headers=headers_b)
    assert forbidden_get.status_code == 403

    # 6. User A updates task to Completed
    update_response = client.put(
        f"/tasks/{task_id}",
        json={"completed": True},
        headers=headers_a
    )
    assert update_response.status_code == 200
    assert update_response.json()["completed"] is True

    # 7. User A deletes their task
    delete_response = client.delete(f"/tasks/{task_id}", headers=headers_a)
    assert delete_response.status_code == 200

    # 8. Post-Check: Fetch tasks should return 0 tasks
    get_response_final = client.get("/tasks", headers=headers_a)
    assert get_response_final.json()["total"] == 0
