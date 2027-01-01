// Load environment variables from the .env file first
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcryptjs");

// Import the existing SQLite database connection from db.js
const db = require("./db");

const app = express();


// Log API requests and HTTP response status
app.use((req, res, next) => {
  const startTime = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startTime;

    console.log(
      `[${new Date().toISOString()}] ` +
      `${req.method} ${req.path} | ` +
      `Status: ${res.statusCode} | ${duration} ms`
    );
  });

  next();
});

// Allowed task status and priority values
const ALLOWED_STATUSES = ["Pending", "In Progress", "Completed"];
const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

// Feature 3: Whitelist of supported SQL sorting expressions (prevents SQL injection)
const TASK_SORT_OPTIONS = {
  newest: "ORDER BY created_at DESC, id DESC",
  oldest: "ORDER BY created_at ASC, id ASC",
  due_date:
    "ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, id ASC",
  priority:
    "ORDER BY CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 WHEN 'Low' THEN 3 ELSE 4 END, id ASC",
};

// ============================================================
// Feature 2: Due Date Helper Functions (UTC YYYY-MM-DD convention)
// SQLite CURRENT_TIMESTAMP stores created_at in UTC, so all date
// validation and overdue checks use UTC YYYY-MM-DD dates for consistency.
// ============================================================
// Return the local calendar date in YYYY-MM-DD format
function getTodayDateLocal(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function validateDueDate(rawDueDate, minDate) {
  if (rawDueDate === undefined || rawDueDate === null) {
    return { valid: true, value: null };
  }

  if (typeof rawDueDate !== "string") {
    return {
      valid: false,
      message: "Due date must be a valid date in YYYY-MM-DD format.",
    };
  }

  const trimmedDate = rawDueDate.trim();
  if (!isValidDateString(trimmedDate)) {
    return {
      valid: false,
      message: "Due date must be a valid date in YYYY-MM-DD format.",
    };
  }

  if (minDate && trimmedDate < minDate) {
    return {
      valid: false,
      message: `Due date cannot be earlier than the task creation date (${minDate}).`,
    };
  }

  return { valid: true, value: trimmedDate };
}

function isTaskOverdue(task, todayLocal) {
  return Boolean(
    task.due_date && task.due_date < todayLocal && task.status !== "Completed"
  );
}

// ============================================================
// Feature 5: Reusable Task Validation Helpers
// ============================================================
function parsePositiveIntId(rawId) {
  const id = Number(rawId);
  if (!/^\d+$/.test(rawId) || !Number.isInteger(id) || id <= 0) {
    return null;
  }
  return id;
}

function validateTaskTitle(rawTitle) {
  if (typeof rawTitle !== "string" || !rawTitle.trim()) {
    return { valid: false, message: "Task title cannot be empty." };
  }
  return { valid: true, value: rawTitle.trim() };
}

function validateTaskDescription(rawDescription) {
  if (rawDescription === undefined || rawDescription === null) {
    return { valid: true, value: null };
  }
  if (typeof rawDescription !== "string") {
    return { valid: false, message: "Task description must be a string." };
  }
  return { valid: true, value: rawDescription.trim() };
}

function validateTaskStatus(rawStatus, defaultStatus) {
  if (rawStatus === undefined) {
    return { valid: true, value: defaultStatus };
  }
  if (
    typeof rawStatus !== "string" ||
    !ALLOWED_STATUSES.includes(rawStatus.trim())
  ) {
    return {
      valid: false,
      message: "Status must be Pending, In Progress, or Completed.",
    };
  }
  return { valid: true, value: rawStatus.trim() };
}

function validateTaskPriority(rawPriority, defaultPriority) {
  if (rawPriority === undefined) {
    return { valid: true, value: defaultPriority };
  }
  if (
    typeof rawPriority !== "string" ||
    !ALLOWED_PRIORITIES.includes(rawPriority.trim())
  ) {
    return {
      valid: false,
      message: "Priority must be Low, Medium, or High.",
    };
  }
  return { valid: true, value: rawPriority.trim() };
}

// ============================================================
// Live Server CORS Configuration
// Change LIVE_SERVER_PORT if VS Code Live Server uses another port
// ============================================================
//const LIVE_SERVER_PORT = 5500;
const LIVE_SERVER_PORT = 8080;
const FRONTEND_ORIGIN = `http://localhost:${LIVE_SERVER_PORT}`;

// 1. CORS middleware: allow Live Server frontend and session cookies
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    credentials: true,
  })
);

// 2. JSON middleware: parse incoming JSON request bodies
app.use(express.json());

// Feature 5: Return clean JSON 400 when a request contains malformed JSON
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      message: "Invalid JSON format in request body.",
    });
  }
  return next(err);
});

// 3. Session middleware: manage user login sessions with cookies
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: false, // false for local HTTP development
    },
  })
);

// Health-check route to confirm the backend server is running
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Student Task Manager backend server is running.",
  });
});

// Register a new user account
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    // Check that all required fields are provided as strings
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Name, email, and password are required.",
      });
    }

    // Remove extra whitespace from name and email, and normalize email to lowercase
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({
        message: "Name, email, and password cannot be empty.",
      });
    }

    // Validate email format
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(cleanEmail)) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    // Require password to be at least 8 characters long
    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters long.",
      });
    }

    // Check if the email is already registered
    const existingUser = db
      .prepare("SELECT id FROM Users WHERE email = ?")
      .get(cleanEmail);

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    // Hash the password before storing it in the database
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert the new user using a parameterized query
    const insertUser = db.prepare(
      "INSERT INTO Users (name, email, password_hash) VALUES (?, ?, ?)"
    );
    const result = insertUser.run(cleanName, cleanEmail, passwordHash);

    return res.status(201).json({
      message: "User registered successfully.",
      user: {
        id: result.lastInsertRowid,
        name: cleanName,
        email: cleanEmail,
      },
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Log in an existing user
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // Validate that email and password are provided as strings
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    // Remove extra spaces from email and convert it to lowercase
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        message: "Email and password cannot be empty.",
      });
    }

    // Look up the user by email using a parameterized SQL query
    const user = db
      .prepare("SELECT id, name, email, password_hash FROM Users WHERE email = ?")
      .get(cleanEmail);

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Compare the entered password with the stored bcrypt hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // Regenerate the session before storing authenticated user data
    req.session.regenerate((err) => {
      if (err) {
        console.error("Session regeneration error:", err);
        return res.status(500).json({
          message: "Internal server error. Please try again later.",
        });
      }

      // Store the user's ID in the session
      req.session.userId = user.id;

      // Save the session explicitly before sending the response
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error("Session save error:", saveErr);
          return res.status(500).json({
            message: "Internal server error. Please try again later.",
          });
        }

        // Return user info without password or password_hash
        return res.status(200).json({
          message: "Login successful.",
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
          },
        });
      });
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Get the currently logged-in user
app.get("/api/me", (req, res) => {
  try {
    // Check whether a logged-in user ID is stored in the session
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    // Retrieve the user's safe details from SQLite using a parameterized query
    const user = db
      .prepare("SELECT id, name, email FROM Users WHERE id = ?")
      .get(req.session.userId);

    // If the user no longer exists in the database, destroy the invalid session
    if (!user) {
      return req.session.destroy((err) => {
        if (err) {
          console.error("Session destroy error:", err);
          return res.status(500).json({
            message: "Internal server error. Please try again later.",
          });
        }

        res.clearCookie("connect.sid", {
          httpOnly: true,
          sameSite: "lax",
          secure: false,
        });

        return res.status(401).json({
          message: "Session is invalid. Please log in again.",
        });
      });
    }

    // Return user details without password or password_hash
    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Get current user error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Log out the currently logged-in user
app.post("/api/logout", (req, res) => {
  // Destroy the current session on the server
  req.session.destroy((err) => {
    if (err) {
      console.error("Logout error:", err);
      return res.status(500).json({
        message: "Failed to log out. Please try again.",
      });
    }

    // Clear the session cookie using options matching our session configuration
    res.clearCookie("connect.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: false,
    });

    return res.status(200).json({
      message: "Logout successful.",
    });
  });
});

// Create one or multiple tasks for the currently logged-in user
app.post("/api/tasks", (req, res) => {
  try {
    // Check if the user is logged in
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        message: "Request body must be a JSON object.",
      });
    }

    // Check whether the request contains a "tasks" array or a single task object
    const isMultipleTasks = body.tasks !== undefined;

    if (isMultipleTasks) {
      if (!Array.isArray(body.tasks) || body.tasks.length === 0) {
        return res.status(400).json({
          message: "Please provide a non-empty array of tasks.",
        });
      }
    }

    const rawTasks = isMultipleTasks ? body.tasks : [body];
    const cleanedTasks = [];
    const todayLocal = getTodayDateLocal();

    // Validate and trim every task before saving anything to the database
    for (let i = 0; i < rawTasks.length; i++) {
      const task = rawTasks[i];
      const prefix = isMultipleTasks ? `Task ${i + 1}: ` : "";

      if (!task || typeof task !== "object" || Array.isArray(task)) {
        return res.status(400).json({
          message: `${prefix}Each task must be an object.`,
        });
      }

      // Feature 5: Validate title, description, status, priority, and due_date using shared helpers
      const titleCheck = validateTaskTitle(task.title);
      if (!titleCheck.valid) {
        return res.status(400).json({
          message: `${prefix}${titleCheck.message}`,
        });
      }

      const descriptionCheck = validateTaskDescription(task.description);
      if (!descriptionCheck.valid) {
        return res.status(400).json({
          message: `${prefix}${descriptionCheck.message}`,
        });
      }

      const statusCheck = validateTaskStatus(task.status, "Pending");
      if (!statusCheck.valid) {
        return res.status(400).json({
          message: `${prefix}${statusCheck.message}`,
        });
      }

      const priorityCheck = validateTaskPriority(task.priority, "Medium");
      if (!priorityCheck.valid) {
        return res.status(400).json({
          message: `${prefix}${priorityCheck.message}`,
        });
      }

      const dueDateCheck = validateDueDate(task.due_date, todayLocal);
      if (!dueDateCheck.valid) {
        return res.status(400).json({
          message: `${prefix}${dueDateCheck.message}`,
        });
      }

      cleanedTasks.push({
        title: titleCheck.value,
        description: descriptionCheck.value,
        status: statusCheck.value,
        priority: priorityCheck.value,
        dueDate: dueDateCheck.value,
      });
    }

    // Prepare parameterized SQL statements
    const insertTask = db.prepare(
      "INSERT INTO Tasks (user_id, title, description, status, priority, due_date) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const selectTask = db.prepare(
      "SELECT id, user_id, title, description, status, priority, due_date, created_at FROM Tasks WHERE id = ?"
    );

    if (isMultipleTasks) {
      // Use a database transaction so either all tasks save or none save
      const insertManyTasks = db.transaction((taskList) => {
        const created = [];
        for (const item of taskList) {
          const result = insertTask.run(
            req.session.userId,
            item.title,
            item.description,
            item.status,
            item.priority,
            item.dueDate
          );
          created.push(selectTask.get(result.lastInsertRowid));
        }
        return created;
      });

      const createdTasks = insertManyTasks(cleanedTasks);

      return res.status(201).json({
        message:
          createdTasks.length === 1
            ? "1 task created successfully."
            : `${createdTasks.length} tasks created successfully.`,
        tasks: createdTasks,
      });
    }

    // Single task insertion
    const singleTask = cleanedTasks[0];
    const result = insertTask.run(
      req.session.userId,
      singleTask.title,
      singleTask.description,
      singleTask.status,
      singleTask.priority,
      singleTask.dueDate
    );
    const newTask = selectTask.get(result.lastInsertRowid);

    return res.status(201).json({
      message: "Task created successfully.",
      task: newTask,
    });
  } catch (error) {
    console.error("Create task error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Retrieve all tasks belonging to the currently logged-in user
// Supports optional filtering (?search=, ?status=, ?priority=, ?due_date=)
// and sorting (?sort=newest|oldest|due_date|priority)
app.get("/api/tasks", (req, res) => {
  try {
    // Check if the user is logged in
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    const { search, status, priority, due_date, sort } = req.query;
    const conditions = ["user_id = ?"];
    const params = [req.session.userId];

    // Feature 3: Validate optional search query (matches title or description)
    if (search !== undefined) {
      if (typeof search !== "string") {
        return res.status(400).json({
          message: "Invalid search parameter.",
        });
      }
      const cleanSearch = search.trim();
      if (cleanSearch) {
        conditions.push("(title LIKE ? OR COALESCE(description, '') LIKE ?)");
        const searchPattern = `%${cleanSearch}%`;
        params.push(searchPattern, searchPattern);
      }
    }

    // Feature 3 & 5: Validate optional status filter using shared helper
    if (status !== undefined) {
      const statusCheck = validateTaskStatus(status, null);
      if (!statusCheck.valid) {
        return res.status(400).json({
          message: statusCheck.message,
        });
      }
      conditions.push("status = ?");
      params.push(statusCheck.value);
    }

    // Feature 5: Validate optional priority filter using shared helper
    if (priority !== undefined) {
      const priorityCheck = validateTaskPriority(priority, null);
      if (!priorityCheck.valid) {
        return res.status(400).json({
          message: priorityCheck.message,
        });
      }
      conditions.push("priority = ?");
      params.push(priorityCheck.value);
    }

    // Feature 2: Validate optional due_date filter
    if (due_date !== undefined) {
      if (typeof due_date !== "string" || !isValidDateString(due_date.trim())) {
        return res.status(400).json({
          message: "Invalid due_date filter. Use a valid calendar date in YYYY-MM-DD format.",
        });
      }
      conditions.push("due_date = ?");
      params.push(due_date.trim());
    }

    // Feature 3: Validate optional sort parameter against the predefined whitelist
    let orderByClause = TASK_SORT_OPTIONS.newest;
    if (sort !== undefined) {
      if (
        typeof sort !== "string" ||
        !Object.prototype.hasOwnProperty.call(TASK_SORT_OPTIONS, sort.trim())
      ) {
        return res.status(400).json({
          message:
            "Invalid sort parameter. Allowed values: newest, oldest, due_date, priority.",
        });
      }
      orderByClause = TASK_SORT_OPTIONS[sort.trim()];
    }

    // Fetch matching tasks owned by the logged-in user with filters applied before sorting
    const query = `SELECT id, user_id, title, description, status, priority, due_date, created_at FROM Tasks WHERE ${conditions.join(" AND ")} ${orderByClause}`;
    const tasks = db.prepare(query).all(...params);

    // Feature 2: Dynamically calculate overdue status without storing it in SQLite
    const todayLocal = getTodayDateLocal();
    const tasksWithOverdue = tasks.map((task) => ({
      ...task,
      is_overdue: isTaskOverdue(task, todayLocal),
    }));

    return res.status(200).json(tasksWithOverdue);
  } catch (error) {
    console.error("Get tasks error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Feature 4: Retrieve dynamic dashboard summary counts for the logged-in user
app.get("/api/tasks/summary", (req, res) => {
  try {
    // Check if the user is logged in
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    // Reuse Feature 2's UTC YYYY-MM-DD convention for consistent overdue counts
    const todayLocal = getTodayDateLocal();

    const summary = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
          COALESCE(SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END), 0) AS in_progress,
          COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completed,
          COALESCE(SUM(CASE WHEN due_date IS NOT NULL AND due_date < ? AND status != 'Completed' THEN 1 ELSE 0 END), 0) AS overdue,
          COALESCE(SUM(CASE WHEN priority = 'High' THEN 1 ELSE 0 END), 0) AS high_priority
        FROM Tasks
        WHERE user_id = ?
        `
      )
      .get(todayLocal, req.session.userId);

    return res.status(200).json(summary);
  } catch (error) {
    console.error("Get task summary error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Update one task belonging to the currently logged-in user
app.put("/api/tasks/:id", (req, res) => {
  try {
    // Check if the user is logged in
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    // Validate that the URL task ID is a positive integer
    const taskId = parsePositiveIntId(req.params.id);
    if (!taskId) {
      return res.status(400).json({
        message: "Invalid task ID. Task ID must be a positive integer.",
      });
    }

    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        message: "Request body must be a JSON object.",
      });
    }

    const { title, description, status, priority, due_date } = body;

    if (
      title === undefined &&
      description === undefined &&
      status === undefined &&
      priority === undefined &&
      due_date === undefined
    ) {
      return res.status(400).json({
        message: "Please provide at least one field to update.",
      });
    }

    // Feature 5: Validate supplied update fields using shared helpers
    if (title !== undefined) {
      const titleCheck = validateTaskTitle(title);
      if (!titleCheck.valid) {
        return res.status(400).json({ message: titleCheck.message });
      }
    }

    if (description !== undefined) {
      const descCheck = validateTaskDescription(description);
      if (!descCheck.valid) {
        return res.status(400).json({ message: descCheck.message });
      }
    }

    if (status !== undefined) {
      const statusCheck = validateTaskStatus(status, null);
      if (!statusCheck.valid) {
        return res.status(400).json({ message: statusCheck.message });
      }
    }

    if (priority !== undefined) {
      const priorityCheck = validateTaskPriority(priority, null);
      if (!priorityCheck.valid) {
        return res.status(400).json({ message: priorityCheck.message });
      }
    }

    // Check due_date format/calendar validity before querying
    if (due_date !== undefined) {
      const formatCheck = validateDueDate(due_date, null);
      if (!formatCheck.valid) {
        return res.status(400).json({
          message: formatCheck.message,
        });
      }
    }

    // Check that the task exists and belongs to the logged-in user
    const existingTask = db
      .prepare(
        "SELECT id, user_id, title, description, status, priority, due_date, created_at FROM Tasks WHERE id = ? AND user_id = ?"
      )
      .get(taskId, req.session.userId);

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    // Feature 2: Validate due_date against the task's original creation date (UTC)
    let cleanDueDate = existingTask.due_date;
    if (due_date !== undefined) {
      //const creationDate = existingTask.created_at.slice(0, 10);
	  
	  const creationDate = getTodayDateLocal(
      new Date(existingTask.created_at.replace(" ", "T") + "Z")
      );
      const dueDateCheck = validateDueDate(due_date, creationDate);
      if (!dueDateCheck.valid) {
        return res.status(400).json({
          message: dueDateCheck.message,
        });
      }
      cleanDueDate = dueDateCheck.value;
    }

    const cleanTitle =
      title !== undefined ? title.trim() : existingTask.title;
    const cleanDescription =
      description === undefined
        ? existingTask.description
        : validateTaskDescription(description).value;
    const cleanStatus =
      status !== undefined ? status.trim() : existingTask.status;
    const cleanPriority =
      priority !== undefined ? priority.trim() : existingTask.priority;

    // Update the task using both task ID and logged-in user ID
    db.prepare(
      "UPDATE Tasks SET title = ?, description = ?, status = ?, priority = ?, due_date = ? WHERE id = ? AND user_id = ?"
    ).run(
      cleanTitle,
      cleanDescription,
      cleanStatus,
      cleanPriority,
      cleanDueDate,
      taskId,
      req.session.userId
    );

    // Fetch and return the updated task
    const updatedTask = db
      .prepare(
        "SELECT id, user_id, title, description, status, priority, due_date, created_at FROM Tasks WHERE id = ? AND user_id = ?"
      )
      .get(taskId, req.session.userId);

    return res.status(200).json({
      message: "Task updated successfully.",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Update task error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Delete one task belonging to the currently logged-in user
app.delete("/api/tasks/:id", (req, res) => {
  try {
    // Check if the user is logged in
    if (!req.session.userId) {
      return res.status(401).json({
        message: "Not authenticated. Please log in.",
      });
    }

    // Validate that the URL task ID is a positive integer
    const taskId = parsePositiveIntId(req.params.id);
    if (!taskId) {
      return res.status(400).json({
        message: "Invalid task ID. Task ID must be a positive integer.",
      });
    }

    // Delete the task only if it matches both task ID and logged-in user ID
    const result = db
      .prepare("DELETE FROM Tasks WHERE id = ? AND user_id = ?")
      .run(taskId, req.session.userId);

    // If no row was deleted, the task does not exist or belongs to another user
    if (result.changes === 0) {
      return res.status(404).json({
        message: "Task not found.",
      });
    }

    return res.status(200).json({
      message: "Task deleted successfully.",
    });
  } catch (error) {
    console.error("Delete task error:", error);
    return res.status(500).json({
      message: "Internal server error. Please try again later.",
    });
  }
});

// Start the server using PORT from .env, defaulting to 3000
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
