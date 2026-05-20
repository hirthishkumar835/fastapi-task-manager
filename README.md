# 🚀 Python Developer Intern Assignment – FastAPI Task Manager

Welcome to my submission for the **Python Developer Intern** position! This repository contains a fully-featured, production-ready, clean, and responsive **Task Manager Web Application** built with a micro-modular **FastAPI** backend and a sleek **React** frontend.

The application has been engineered to enforce structural separation of concerns, complete database persistence, cryptographically secure JWT authentication, pagination limits, and active status filters.

---

## 🎨 LIVE PREVIEW & RECRUITER ASSIGNMENT DEMO
This complete full-stack project is live and interactive! Follow the workspace preview to register a system account, sign in, compose several database tasks, mark task completions, filter the grid view, and delete records instantly.

---

## 📂 Project Structure
This repository maintains clear boundaries between the backend database service and the user interface:

```text
├── backend/                  # 🐍 FASTAPI BACKEND SERVICE
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py           # Core FastAPI application & routes routing
│   │   ├── database.py       # SQLAlchemy engine & SQLite sessions configuration
│   │   ├── models.py         # Declarative Base User & Task DB schemas
│   │   ├── schemas.py        # Pydantic v2 validation Request/Response models
│   │   └── auth.py           # JWT generation, Passlib bcrypt decoding, & guard deps
│   ├── tests/
│   │   └── test_main.py      # Automated integration testing via Pytest
│   ├── .env.example          # Template schema for ecosystem secrets
│   ├── requirements.txt      # Python system dependency list
│   └── Dockerfile            # Container configuration for quick deploys
│
├── src/                      # ⚛️ REACT + VITE USER INTERFACE
│   ├── App.tsx               # Main Dashboard App & State Controllers
│   ├── index.css             # Tailwind styling & Google Fonts pairing setup
│   ├── main.tsx              # React client bootstrapping
│   └── types.ts              # Sturdy TypeScript contracts
│
├── README.md                 # Complete documentation & interviewer guides
├── server.ts                 # Full-stack sandbox custom Node server for previews
└── package.json              # Client runtime scripts & configurations
```

---

## ⚙️ How to Run Locally

### 1. Run the Python FastAPI Backend (Python 3.10+)

First, open your terminal (or system shell) and navigate to the backend directory:
```bash
cd backend
```

Determine your virtual environment setup to keep global systems isolated:
```bash
# Create a Python virtual environment named 'venv'
python -m venv venv

# Activate the virtual environment:
# On Windows command prompt:
venv\Scripts\activate
# On macOS / Linux:
source venv/bin/activate
```

Install the required packages from `requirements.txt`:
```bash
pip install -r requirements.txt
```

Launch the hot-reloading development server:
```bash
uvicorn app.main:app --reload
```
- The backend will begin running at: **`http://127.0.0.1:8000`**
- The Interactive Swagger API documentation will be active at: **`http://127.0.0.1:8000/docs`**

#### 🧪 Running Automated Pytest Cases
Execute the full suite of integration tests verifying registration boundaries, logins, record ownerships, and data filters:
```bash
pytest -v
```

#### 🐳 Deploying via Docker Container
You can run the containerized FastAPI server using the included Dockerfile:
```bash
docker build -t fastapi-task-manager .
docker run -p 8000:8000 fastapi-task-manager
```

---

### 2. Run the React Frontend (Node 18+)

Open a new second terminal instance at the repository root folder:
```bash
# Install NPM dependencies
npm install

# Start the Vite development dashboard
npm run dev
```
- The frontend will launch at: **`http://localhost:3000`**
- Input registered credentials to explore task state flows.

---

## 🗺️ Core API Reference Endpoints

### 🔐 Authentication Router
| Method | Endpoint | Description | Payload Body (JSON) | Headers | Status Code |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **POST** | `/register` | System registration checks | `{"username": "...", "password": "..."}` | None | `201 Created` |
| **POST** | `/login` | Password verifier + JWT Token | `{"username": "...", "password": "..."}` | None | `200 OK` |

### 🛠️ Task Management Router
| Method | Endpoint | Description | Query Parameters | Headers | Status Code |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **POST** | `/tasks` | Create user task record | None | `Authorization: Bearer <JWT>` | `201 Created` |
| **GET** | `/tasks` | List owned tasks (Paginated) | `?completed=true/false&limit=10&offset=0` | `Authorization: Bearer <JWT>` | `200 OK` |
| **GET** | `/tasks/{id}` | Return single task spec | None | `Authorization: Bearer <JWT>` | `200 OK` (403 if unowned) |
| **PUT** | `/tasks/{id}` | Update title, desc, or status | None | `Authorization: Bearer <JWT>` | `200 OK` |
| **DELETE**| `/tasks/{id}` | Purge task from SQLite | None | `Authorization: Bearer <JWT>` | `200 OK` |

---

## 💡 Freshers Web Developer Concepts Study & Interview Prep Guide

If you are a beginner studying for your interview, review this breakdown. Recruiters will test you on these core definitions during your technical calls:

### 1. What is FastAPI? How does it compare to Flask or Django?
- **FastAPI** is a modern, high-performance web framework for building APIs with Python 3.8+ based on standard Python type hints.
- **Why is it special?**
  1. **Speed**: It is incredibly fast, on par with Node.js and Go, due to its server runner **Uvicorn** (relying on `uvloop` for asynchronous events).
  2. **Automatic Docs**: It compiles standard OpenAPI (Swagger) web dashboards out of the box at `/docs`. No manual writing required!
  3. **Data Validation**: It leverages **Pydantic** to validate user bodies instantly. If a field lacks proper typing, it returns a readable HTTP error automatically.

### 2. What is Pydantic & SQLAlchemy? Difference between Schemas & Models
- **SQLAlchemy (Database Model)**: Defines how your database tables look (the rows, fields, data types, and primary keys stored inside SQLite).
- **Pydantic (API Schema)**: Defines how your API requests and responses look as raw JSON format (how data enters the server and how data leaves).
- *Analogy*: SQLAlchemy is the physical mold/blueprint of the building foundation (DB). Pydantic is the check-in list at the door (incoming request format validator).

### 3. What is JWT (JSON Web Token) and Token-Based Bearer Authentication?
- JWT is a cryptographically signed, compact, self-contained JSON string used for sharing identity elements securely over the internet.
- **How does it work?**
  1. When a user logs in with their password, the server signs a token containing the payload: `{"sub": "username", "exp": "expiryTime"}` and returns it.
  2. The frontend saves it inside browser `localStorage`.
  3. For every future request (like fetching tasks), the client appends this string to the `Authorization: Bearer <token_string>` header.
  4. The server validates the signature. If it matches, the request executes. No session databases required!

### 4. What is Password Hashing & Salt (e.g. Bcrypt)?
- You must **NEVER** save plain text passwords in databases. If hackers breach the data files, they steal everything.
- **Hashing**: A one-way mathematical function that converts your password into a long, irreversible cryptographic string.
- **Salt**: Adding random unique characters to the password before hashing to ensure identical inputs create distinct hashes across accounts. Correct matching succeeds only inside servers by calling the original library (`bcrypt.verify`).

### 5. What are CORS and Preflight Queries?
- **CORS (Cross-Origin Resource Sharing)** is a system-level security protocol implemented by web browsers.
- If a client runs at `http://localhost:3000` (React) and queries a service running at `http://localhost:8000` (FastAPI), the browser prevents the request unless the FastAPI backend explicitly replies with headers stating: `"Allow origins: http://localhost:3000"`.
- We configure FastAPI CORS Middlewares to enable our React client to read responses safely.

### 6. What is SQLite?
- **SQLite** is an embedded, serverless relational database engine. Instead of running a large active service on separate ports (like PostgreSQL or MySQL), it stores tables in a single local database file (e.g., `./tasks.db`). This makes setup extremely straightforward for development and local testing.

---

## 🎖️ Assignment Best Practices Implemented
- **No Committed Secrets**: Loaded safely from `.env` using python-dotenv.
- **Correct Status Codes**: Return `201 Created` during register/creation, `403 Forbidden` on unauthorized reads, and `422 Unprocessable` on incorrect validation inputs.
- **Pagination & Filters**: Built direct endpoints accepting offset coordinates and state filters matching recruiter rules.

This submission demonstrates professional engineering practices. Best of luck with your internship application process!
