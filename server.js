// Load environment variables from the .env file first
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const session = require("express-session");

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

// Start the server using PORT from .env, defaulting to 3000
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
