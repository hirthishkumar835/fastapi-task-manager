import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "super_secret_python_intern_key_2026";
const DB_FILE = path.join(process.cwd(), "db.json");

// Define TypeScript types for the custom Express Database
interface User {
  id: number;
  username: string;
  password_hash: string;
  salt: string;
}

interface Task {
  id: number;
  user_id: number;
  title: string;
  description: string;
  completed: boolean;
  created_at: string;
}

interface DatabaseSchema {
  users: User[];
  tasks: Task[];
}

// Ensure database file exists
function initDb(): DatabaseSchema {
  if (!fs.existsSync(DB_FILE)) {
    const initialData: DatabaseSchema = { users: [], tasks: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
    return initialData;
  }
  try {
    const content = fs.readFileSync(DB_FILE, "utf-8");
    return JSON.parse(content);
  } catch (err) {
    const initialData: DatabaseSchema = { users: [], tasks: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
    return initialData;
  }
}

function saveDb(data: DatabaseSchema) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Password cryptography using pbkdf2
function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return { hash, salt };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const verifyHash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return hash === verifyHash;
}

// Express App Configuration
app.use(express.json());

// Express Middleware to authenticate API requests (JWT Bearer Token)
interface AuthenticatedRequest extends express.Request {
  user?: { id: number; username: string };
}

const authenticateToken = (
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): void => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({ detail: "Authorization token required" });
    return;
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      res.status(401).json({ detail: "Invalid or expired token" });
      return;
    }
    req.user = decoded as { id: number; username: string };
    next();
  });
};

// =============================
// AUTHENTICATION ENDPOINTS
// =============================

// User Registration
app.post("/register", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(422).json({ detail: "Username and password are required" });
    return;
  }

  const db = initDb();
  const existingUser = db.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );

  if (existingUser) {
    res.status(400).json({ detail: "Username is already registered" });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const newUser: User = {
    id: db.users.length > 0 ? db.users[db.users.length - 1].id + 1 : 1,
    username,
    password_hash: hash,
    salt,
  };

  db.users.push(newUser);
  saveDb(db);

  res.status(201).json({
    message: "Registration successful",
    user: { id: newUser.id, username: newUser.username },
  });
});

// User Login - Generates JWT Token
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    res.status(422).json({ detail: "Username and password are required" });
    return;
  }

  const db = initDb();
  const user = db.users.find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );

  if (!user || !verifyPassword(password, user.password_hash, user.salt)) {
    res.status(401).json({ detail: "Invalid creditentials" });
    return;
  }

  // Generate JWT Token
  const token = jwt.sign(
    { id: user.id, username: user.username },
    JWT_SECRET,
    { expiresIn: "24h" }
  );

  res.status(200).json({
    access_token: token,
    token_type: "bearer",
    user: { id: user.id, username: user.username },
  });
});

// =============================
// TASK MANAGEMENT ENDPOINTS
// =============================

// Create Task
app.post("/tasks", authenticateToken as express.RequestHandler, (req: AuthenticatedRequest, res) => {
  const { title, description } = req.body;

  if (!title) {
    res.status(422).json({ detail: "Task title is required" });
    return;
  }

  const db = initDb();
  const newTask: Task = {
    id: db.tasks.length > 0 ? db.tasks[db.tasks.length - 1].id + 1 : 1,
    user_id: req.user!.id,
    title,
    description: description || "",
    completed: false,
    created_at: new Date().toISOString(),
  };

  db.tasks.push(newTask);
  saveDb(db);

  res.status(201).json(newTask);
});

// Get All Tasks (Supports Filtering & Pagination)
app.get("/tasks", authenticateToken as express.RequestHandler, (req: AuthenticatedRequest, res) => {
  const db = initDb();
  const userId = req.user!.id;

  // Filter tasks created by logged-in user only
  let userTasks = db.tasks.filter((t) => t.user_id === userId);

  // Apply Filtering (?completed=true/false)
  const completedFilter = req.query.completed;
  if (completedFilter !== undefined) {
    const targetCompleted = completedFilter === "true";
    userTasks = userTasks.filter((t) => t.completed === targetCompleted);
  }

  // Apply Pagination (?limit=10&offset=0)
  const limit = parseInt(req.query.limit as string) || 10;
  const offset = parseInt(req.query.offset as string) || 0;

  const paginatedTasks = userTasks.slice(offset, offset + limit);

  res.status(200).json({
    total: userTasks.length,
    limit,
    offset,
    tasks: paginatedTasks,
  });
});

// Get Specific Task
app.get("/tasks/:id", authenticateToken as express.RequestHandler, (req: AuthenticatedRequest, res) => {
  const taskId = parseInt(req.params.id);
  const db = initDb();
  const task = db.tasks.find((t) => t.id === taskId);

  if (!task) {
    res.status(404).json({ detail: "Task not found" });
    return;
  }

  // Verify task ownership
  if (task.user_id !== req.user!.id) {
    res.status(403).json({ detail: "You do not have permission to view this task" });
    return;
  }

  res.status(200).json(task);
});

// Update Task (Modify status/details)
app.put("/tasks/:id", authenticateToken as express.RequestHandler, (req: AuthenticatedRequest, res) => {
  const taskId = parseInt(req.params.id);
  const { title, description, completed } = req.body;
  const db = initDb();

  const taskIndex = db.tasks.findIndex((t) => t.id === taskId);
  if (taskIndex === -1) {
    res.status(404).json({ detail: "Task not found" });
    return;
  }

  const task = db.tasks[taskIndex];

  // Verify task ownership
  if (task.user_id !== req.user!.id) {
    res.status(403).json({ detail: "You do not have permission to modify this task" });
    return;
  }

  // Update parameters if provided
  if (title !== undefined) task.title = title;
  if (description !== undefined) task.description = description;
  if (completed !== undefined) task.completed = !!completed;

  db.tasks[taskIndex] = task;
  saveDb(db);

  res.status(200).json(task);
});

// Delete Task
app.delete("/tasks/:id", authenticateToken as express.RequestHandler, (req: AuthenticatedRequest, res) => {
  const taskId = parseInt(req.params.id);
  const db = initDb();

  const taskIndex = db.tasks.findIndex((t) => t.id === taskId);
  if (taskIndex === -1) {
    res.status(404).json({ detail: "Task not found" });
    return;
  }

  const task = db.tasks[taskIndex];

  // Verify task ownership
  if (task.user_id !== req.user!.id) {
    res.status(403).json({ detail: "You do not have permission to delete this task" });
    return;
  }

  db.tasks.splice(taskIndex, 1);
  saveDb(db);

  res.status(200).json({ message: "Task deleted successfully", id: taskId });
});

// Initialize full-stack integration with Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // In development mode, mount Vite dev middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve the compiled build directory
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express application serving backend API and frontend pages on http://localhost:${PORT}`);
  });
}

startServer();
