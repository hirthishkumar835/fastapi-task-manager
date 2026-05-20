import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  Circle,
  Trash2,
  Plus,
  LogOut,
  User,
  Lock,
  Calendar,
  Loader2,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Check,
  Award
} from "lucide-react";
import { Task, TaskListResponse } from "./types";

export default function App() {
  // Authentication states
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [username, setUsername] = useState<string | null>(() => localStorage.getItem("username"));
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Task list states
  const [tasks, setTasks] = useState<Task[]>([]);
  const [totalTasks, setTotalTasks] = useState(0);
  const [filter, setFilter] = useState<"all" | "completed" | "pending">("all");
  const [limit] = useState(5);
  const [offset, setOffset] = useState(0);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);

  // New task form states
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  // Notification system
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Helper to show custom toasts
  const toast = (message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Auto-fetch tasks when authenticated, or when filter/offset shifts
  useEffect(() => {
    if (token) {
      fetchTasks();
    }
  }, [token, filter, offset]);

  // Network Fetch Tasks API Call
  const fetchTasks = async () => {
    setIsLoadingTasks(true);
    try {
      let url = `/tasks?limit=${limit}&offset=${offset}`;
      if (filter === "completed") {
        url += "&completed=true";
      } else if (filter === "pending") {
        url += "&completed=false";
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const data: TaskListResponse = await response.json();
        setTasks(data.tasks);
        setTotalTasks(data.total);
      } else {
        const errData = await response.json();
        if (response.status === 401) {
          handleLogout();
          toast("Session expired or invalid token. Please log in again.", "error");
        } else {
          toast(errData.detail || "Failed to retrieve tasks", "error");
        }
      }
    } catch (err) {
      toast("Backend connection error. Please try again.", "error");
    } finally {
      setIsLoadingTasks(false);
    }
  };

  // Post User Registration API Call
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authUsername.trim().length < 3) {
      toast("Username must be at least 3 characters", "error");
      return;
    }
    if (authPassword.length < 6) {
      toast("Password must be at least 6 characters", "error");
      return;
    }

    setAuthLoading(true);
    try {
      const response = await fetch("/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword,
        }),
      });

      const data = await response.json();

      if (response.status === 201) {
        toast("Account created successfully! Logging in...", "success");
        // Automatically proceed to login after successful register
        handleLogin(e, true);
      } else {
        toast(data.detail || "Registration failed", "error");
        setAuthLoading(false);
      }
    } catch (err) {
      toast("Backend connection error. Registration failed.", "error");
      setAuthLoading(false);
    }
  };

  // Post User Login API Call
  const handleLogin = async (e: React.FormEvent, isAuto = false) => {
    if (e && !isAuto) e.preventDefault();

    if (authUsername.trim() === "" || authPassword === "") {
      toast("Please provide both username and password", "error");
      return;
    }

    setAuthLoading(true);
    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: authUsername.trim(),
          password: authPassword,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        const receivedToken = data.access_token;
        const loggedUsername = authUsername.trim();

        localStorage.setItem("token", receivedToken);
        localStorage.setItem("username", loggedUsername);

        setToken(receivedToken);
        setUsername(loggedUsername);
        toast(`Welcome back, ${loggedUsername}!`, "success");
        
        // Reset inputs
        setAuthUsername("");
        setAuthPassword("");
        setOffset(0);
      } else {
        toast(data.detail || "Invalid credentials", "error");
      }
    } catch (err) {
      toast("Backend connection error. Login failed.", "error");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    setToken(null);
    setUsername(null);
    setTasks([]);
    toast("Signed out successfully", "success");
  };

  // Post Create Task API Call
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) {
      toast("Task title is required", "error");
      return;
    }

    setIsCreatingTask(true);
    try {
      const response = await fetch("/tasks", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          description: newTaskDesc.trim(),
        }),
      });

      if (response.status === 201) {
        toast("Task created successfully!", "success");
        setNewTaskTitle("");
        setNewTaskDesc("");
        // Refresh tasks and reset pagination to showing newest first
        setOffset(0);
        fetchTasks();
      } else {
        const errData = await response.json();
        toast(errData.detail || "Failed to create task", "error");
      }
    } catch (err) {
      toast("Network connection error", "error");
    } finally {
      setIsCreatingTask(false);
    }
  };

  // Put Mark Task Completion API Call
  const handleToggleCompleted = async (task: Task) => {
    try {
      const response = await fetch(`/tasks/${task.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          completed: !task.completed,
        }),
      });

      if (response.ok) {
        toast(
          `Task marked as ${!task.completed ? "completed" : "pending"}!`,
          "success"
        );
        fetchTasks();
      } else {
        const errData = await response.json();
        toast(errData.detail || "Failed to update task", "error");
      }
    } catch (err) {
      toast("Error connecting to server", "error");
    }
  };

  // Delete Task API Call
  const handleDeleteTask = async (taskId: number) => {
    try {
      const response = await fetch(`/tasks/${taskId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        toast("Task deleted successfully", "success");
        // Adjust pagination offset if current offset is empty of pages
        if (tasks.length === 1 && offset > 0) {
          setOffset(Math.max(0, offset - limit));
        } else {
          fetchTasks();
        }
      } else {
        const errData = await response.json();
        toast(errData.detail || "Failed to delete task", "error");
      }
    } catch (err) {
      toast("Error connecting to server", "error");
    }
  };

  // Pagination page calculators
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(totalTasks / limit) || 1;

  const handlePrevPage = () => {
    if (offset > 0) {
      setOffset(Math.max(0, offset - limit));
    }
  };

  const handleNextPage = () => {
    if (offset + limit < totalTasks) {
      setOffset(offset + limit);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between text-slate-800 antialiased font-sans">
      
      {/* Toast Notification Container */}
      <div className="fixed top-4 right-4 z-50 pointer-events-none max-w-sm w-full">
        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, y: -10 }}
              transition={{ duration: 0.2 }}
              className={`p-4 rounded-xl shadow-lg border flex items-center space-x-3 pointer-events-auto ${
                notification.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              <div className="shrink-0">
                {notification.type === "success" ? (
                  <div className="bg-emerald-200 text-emerald-800 rounded-full p-1">
                    <Check className="h-4 w-4" />
                  </div>
                ) : (
                  <div className="bg-rose-200 text-rose-800 rounded-full p-1">
                    <AlertCircle className="h-4 w-4" />
                  </div>
                )}
              </div>
              <p className="text-sm font-medium">{notification.message}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content Areas */}
      <main className="flex-grow py-8 px-4 sm:px-6 lg:px-8">
        
        {/* State A: Landing page/Auth Screen */}
        {!token ? (
          <div className="max-w-md mx-auto mt-12 sm:mt-20">
            {/* Minimal and Professional Header card */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center p-3 bg-blue-600 rounded-2xl text-white shadow-xl shadow-blue-100 mb-4 ring-8 ring-blue-50">
                <Award className="h-6 w-6 animate-pulse" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-950">FastAPI Task Manager</h1>
              <p className="text-sm text-slate-500 mt-2 max-w-xs mx-auto">
                Python Developer Intern Assignment Dashboard. Secure authentication and CRUD database synchronization.
              </p>
            </div>

            <motion.div 
              layout
              className="bg-white border border-slate-200/80 rounded-2xl shadow-xl shadow-slate-100 overflow-hidden"
            >
              {/* Form Navigation Headers */}
              <div className="flex border-b border-slate-100 bg-slate-50/50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setAuthUsername("");
                    setAuthPassword("");
                  }}
                  className={`flex-1 py-3 text-sm font-semibold rounded-xl transition ${
                    authMode === "login"
                      ? "bg-white text-blue-600 shadow-sm border border-slate-100"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setAuthUsername("");
                    setAuthPassword("");
                  }}
                  className={`flex-1 py-3 text-sm font-semibold rounded-xl transition ${
                    authMode === "register"
                      ? "bg-white text-blue-600 shadow-sm border border-slate-100"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Action Form */}
              <form onSubmit={authMode === "login" ? (e) => handleLogin(e) : handleRegister} className="p-6 sm:p-8 space-y-5">
                <div>
                  <label htmlFor="username" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">
                    Username
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <User className="h-4 w-4" />
                    </div>
                    <input
                      id="username"
                      type="text"
                      required
                      placeholder="e.g. hirthish_fresher"
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      id="password"
                      type="password"
                      required
                      placeholder="Min 6 characters"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-850 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-100 hover:shadow-xl transition flex items-center justify-center space-x-2 disabled:bg-slate-300 disabled:shadow-none"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing Auth...</span>
                    </>
                  ) : authMode === "login" ? (
                    <span>Log In to Dashboard</span>
                  ) : (
                    <span>Register New Account</span>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        ) : (
          
          /* State B: Tasks Dashboard (Authenticated) */
          <div className="max-w-5xl mx-auto space-y-8">
            
            {/* Header section */}
            <header className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="bg-emerald-50 rounded-xl p-3 text-emerald-600 border border-emerald-100">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-950">Active Dashboard</h1>
                  <p className="text-sm text-slate-500">
                    Logged in as <span className="text-blue-600 font-semibold">{username}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full sm:w-auto px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-semibold rounded-xl transition flex items-center justify-center space-x-2"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </header>

            {/* Layout grid: left sidebar for creating tasks, right columns for task view */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Create Task Module */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center space-x-2 text-slate-950">
                    <Plus className="h-5 w-5 text-blue-600" />
                    <h2 className="text-lg font-bold">Create New Task</h2>
                  </div>
                  
                  <form onSubmit={handleCreateTask} className="space-y-4">
                    <div>
                      <label htmlFor="task_title" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                        Task Title *
                      </label>
                      <input
                        id="task_title"
                        type="text"
                        required
                        placeholder="e.g. Setup SQLite schema"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                      />
                    </div>

                    <div>
                      <label htmlFor="task_desc" className="block text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                        Description (Optional)
                      </label>
                      <textarea
                        id="task_desc"
                        rows={3}
                        placeholder="Describe technical implementation details..."
                        value={newTaskDesc}
                        onChange={(e) => setNewTaskDesc(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isCreatingTask}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-805 text-white font-semibold text-sm rounded-xl shadow-md flex items-center justify-center space-x-2 transition disabled:bg-slate-300"
                    >
                      {isCreatingTask ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Creating File Record...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
                          <span>Add Task to Database</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* Recruiter Cheat Sheet explaining system backend architecture */}
                <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-2xl p-6 shadow-xl border border-slate-800 space-y-4">
                  <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-400">Internship Project Specs</h3>
                  <div className="space-y-3 text-xs text-slate-300">
                    <p>
                      This application has a fully modular **Python (FastAPI)** backend placed inside the `/backend` folder.
                    </p>
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-400">API Server:</span>
                        <span className="font-mono text-emerald-400">FastAPI</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">ORM / Engine:</span>
                        <span className="font-mono text-emerald-400">SQLAlchemy + SQLite</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Auth Paradigm:</span>
                        <span className="font-mono text-emerald-400">JWT (Secret Encoded)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Model Validation:</span>
                        <span className="font-mono text-emerald-400">Pydantic v2 Models</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Task List and Controls */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* Filters and Header Toolbar */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center space-x-2">
                    <Filter className="h-4 w-4 text-slate-400 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Filters</span>
                  </div>
                  
                  {/* Category Filter Toggles */}
                  <div className="flex bg-slate-100 rounded-xl p-1 w-full md:w-auto">
                    {[
                      { key: "all", label: "All Tasks" },
                      { key: "pending", label: "Active" },
                      { key: "completed", label: "Completed" }
                    ].map((btn) => (
                      <button
                        key={btn.key}
                        onClick={() => {
                          setFilter(btn.key as any);
                          setOffset(0); // reset page view
                        }}
                        className={`flex-1 md:flex-initial px-4 py-2 text-xs font-semibold rounded-lg transition ${
                          filter === btn.key
                            ? "bg-white text-slate-900 shadow-sm"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Task Item Stack */}
                <div className="space-y-4">
                  <AnimatePresence mode="popLayout">
                    {isLoadingTasks ? (
                      <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center shadow-xs flex flex-col items-center justify-center space-y-3">
                        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
                        <p className="text-sm font-medium text-slate-500">Querying database records...</p>
                      </div>
                    ) : tasks.length === 0 ? (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center shadow-xs"
                      >
                        <CheckCircle2 className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-base font-bold text-slate-900">No tasks found</h3>
                        <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                          {filter === "all"
                            ? "You are up to date! Start adding tasks to your list using the scheduler form."
                            : `There are no ${filter} tasks right now.`}
                        </p>
                      </motion.div>
                    ) : (
                      tasks.map((task) => (
                        <motion.div
                          key={task.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          layout
                          className={`bg-white border rounded-2xl p-5 shadow-xs transition select-none flex items-start justify-between gap-4 ${
                            task.completed
                              ? "border-emerald-100 bg-emerald-50/10"
                              : "border-slate-200/80 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-start space-x-3.5 flex-1 min-w-0">
                            {/* Completion Toggle Button */}
                            <button
                              type="button"
                              onClick={() => handleToggleCompleted(task)}
                              className="mt-1 shrink-0 transition hover:scale-115 active:scale-95 cursor-pointer text-slate-400 hover:text-blue-600"
                            >
                              {task.completed ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 bg-emerald-50 rounded-full" />
                              ) : (
                                <Circle className="h-5 w-5 text-slate-300" />
                              )}
                            </button>

                            {/* Title & Description Info */}
                            <div className="flex-1 min-w-0">
                              <h4
                                className={`text-sm font-semibold truncate ${
                                  task.completed
                                    ? "text-slate-400 line-through font-normal"
                                    : "text-slate-900"
                                }`}
                              >
                                {task.title}
                              </h4>
                              {task.description && (
                                <p
                                  className={`text-xs mt-1.5 leading-relaxed break-words ${
                                    task.completed ? "text-slate-400/80" : "text-slate-500"
                                  }`}
                                >
                                  {task.description}
                                </p>
                              )}
                              
                              {/* Date badge */}
                              <div className="flex items-center space-x-1 text-[10px] font-medium text-slate-400 mt-3 font-mono">
                                <Calendar className="h-3 w-3" />
                                <span>
                                  {new Date(task.created_at).toLocaleDateString(undefined, {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Delete Action Trigger button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-slate-400 hover:text-red-500 p-1.5 hover:bg-slate-50 rounded-lg transition"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>

                {/* Pagination bar controls */}
                {!isLoadingTasks && tasks.length > 0 && (
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex items-center justify-between font-mono text-xs text-slate-500">
                    <div>
                      Page <span className="font-semibold text-slate-950">{currentPage}</span> of{" "}
                      <span className="font-semibold text-slate-950">{totalPages}</span>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={handlePrevPage}
                        disabled={offset === 0}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 font-mono transition inline-flex items-center space-x-1"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        onClick={handleNextPage}
                        disabled={offset + limit >= totalTasks}
                        className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 font-mono transition inline-flex items-center space-x-1"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer copyright info */}
      <footer className="py-6 border-t border-slate-200/60 bg-white/50 text-center text-xs text-slate-400">
        <p>Python Developer Intern Assignment • Clean FastAPI SQLite Architecture • Built for Premium Review</p>
      </footer>
    </div>
  );
}
