// Load environment variables from the .env file first
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcryptjs");

// Import the existing SQLite database connection from db.js
const db = require("./db");

const app = express();

// ============================================================
// Live Server CORS Configuration
// Change LIVE_SERVER_PORT if VS Code Live Server uses another port
// ============================================================
const LIVE_SERVER_PORT = 5500;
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

// Start the server using PORT from .env, defaulting to 3000
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
