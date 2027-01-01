# Student Task Manager

## 1. Project Overview

Student Task Manager is a full-stack web application designed to help students organize and manage their personal tasks through a protected dashboard.

**Project status:** Implemented for local development, with core workflows and advanced features tested during classroom exercises.

**Repository:** [thanschen/student-task-manager](https://github.com/thanschen/student-task-manager)

### Implemented Features

- User registration, login, and logout.
- Secure password hashing and session-based authentication.
- Protected dashboard with periodic session verification and automatic login redirection on session verification failure.
- Add, view, edit, and delete personal tasks (CRUD).
- Task statuses: Pending, In Progress, and Completed.
- Priority management: Low, Medium, and High.
- Optional due date management and automatic overdue identification.
- Overdue formatting in display and edit modes, updated when the due date or status changes.
- Combined search, status and priority filtering.
- Sorting by newest, oldest, earliest due date, or highest priority.
- Dynamic filtered task counts (e.g., Showing 5 of 8 tasks).
- Six dashboard summary cards: Total, Pending, In Progress, Completed, Overdue, and High Priority.
- Frontend and backend input validation.
- Secure task ownership: students can only access their own tasks.
- Server-side API logging with timestamps, methods, endpoints, HTTP status codes, and response times.

### Dashboard Counting Rules

Total = Pending + In Progress + Completed. Overdue and High Priority are overlapping subsets of total tasks, not additional status categories. Dashboard summary counts reflect all saved tasks belonging to the logged-in user. Filtered counts reflect the matching tasks; sorting changes only the display order.

A task is overdue when its due date is earlier than today's UTC date and its status is not Completed.

## Application Screenshots

### Login Page
![Login Page](screenshots/login.png)

### User Registration
![Registration Page](screenshots/registration1.png)
![Registration Page](screenshots/registration2.png)

### Enhanced Dashboard
![Dashboard](screenshots/dashboard.png)

### Task Creation
![Task Creation](screenshots/task-creation.png)

### Overdue Task Management
![Overdue Task](screenshots/overdue-task.png)

### Task Editing
![Edit Task](screenshots/edit-task.png)

### Search, Filtering, Sorting and Result Counts
![Search and Filtering](screenshots/search-filter-sort.png)

### Task Validation
![Task Validation](screenshots/validation1.png)
![Task Validation](screenshots/validation2.png)

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| HTML | Frontend page structure |
| CSS | Styling and responsive layout |
| JavaScript | Frontend functionality and API communication |
| Node.js | Backend JavaScript runtime |
| Express.js | Backend server and REST APIs |
| SQLite | Database storage |
| better-sqlite3 | Database connection and operations |
| bcryptjs | Password hashing and verification |
| express-session | Session-based authentication |
| dotenv | Environment configuration |
| cors | Cross-origin frontend and backend communication |
| Antigravity | Development environment and AI-assisted coding |
| Git | Version control |
| GitHub | Remote repository |
| Live Server | Local frontend development server |

## 3. Project Folder Structure

```text
student-task-manager/
├── public/
│   ├── index.html
│   ├── dashboard.html
│   ├── style.css
│   ├── auth.js
│   └── dashboard.js
├── screenshots/
│   ├── login.png
│   ├── registration.png
│   ├── dashboard.png
│   ├── task-creation.png
│   ├── overdue-task.png
│   ├── edit-task.png
│   ├── search-filter-sort.png
│   ├── validation1.png
│   └── validation2.png
├── db.js
├── server.js
├── .env
├── .env.example
├── .gitignore
├── README.md
├── package.json
└── package-lock.json
```

All frontend source files remain inside `public`. The `screenshots/` directory contains documentation images. Keep the real `.env`, local SQLite database, generated dependencies and logs on your computer; do not publish them.

| File | Purpose |
|---|---|
| `public/index.html` | Registration and login page |
| `public/dashboard.html` | Student task management dashboard |
| `public/style.css` | Shared frontend styling |
| `public/auth.js` | Registration and login functionality |
| `public/dashboard.js` | Task management and dashboard functionality |
| `screenshots/` | Frontend application screenshots and testing evidence |
| `db.js` | Database connection and table initialization |
| `server.js` | Express server, authentication, validation, API endpoints, and request logging |
| `.env` | Private environment configuration |
| `.env.example` | Example environment configuration |
| `.gitignore` | Files excluded from Git |
| `README.md` | Project documentation |
| `package.json` | Project configuration and dependencies |
| `package-lock.json` | Exact dependency versions |

## 4. Database Design

The application uses SQLite with two related tables. The local database is `student_tasks.db`.

### Users Table

| Column | Data Type | Constraint |
|---|---|---|
| id | INTEGER | Primary Key |
| name | TEXT | NOT NULL |
| email | TEXT | UNIQUE, NOT NULL |
| password_hash | TEXT | NOT NULL |

### Tasks Table

| Column | Data Type | Constraint |
|---|---|---|
| id | INTEGER | Primary Key |
| user_id | INTEGER | Foreign Key, NOT NULL |
| title | TEXT | NOT NULL |
| description | TEXT | Optional |
| status | TEXT | Pending, In Progress, or Completed; application default: Pending |
| priority | TEXT | Low, Medium, or High; application default: Medium |
| due_date | TEXT | Optional valid date in YYYY-MM-DD format |
| created_at | DATETIME | Default: CURRENT_TIMESTAMP |

### Database Relationship

```text
USERS                          TASKS
------------------             ------------------
id (PK) ────────┐              id (PK)
name            └────────────< user_id (FK)
email                          title
password_hash                  description
                               status
                               priority
                               due_date
                               created_at

        One-to-Many Relationship (1:N)
```

One user can have multiple tasks. Each task belongs to only one user. Preserve existing records when adding missing columns through schema migration; back up the database before changing its schema.

### Data Security and Validation Requirements

- Hash passwords with bcryptjs before storage.
- Identify the logged-in user through the session, not a frontend-supplied `user_id`.
- Verify task ownership for every protected database operation.
- Allow only `Pending`, `In Progress`, and `Completed` task statuses.
- Allow only `Low`, `Medium`, and `High` priority levels.
- Validate due dates and reject invalid calendar dates.
- Reject empty task titles.
- Validate task data on both frontend and backend.
- Enable SQLite foreign key enforcement and use prepared statements.
- Never return password hashes in API responses.
- Redirect users to the login page when session verification fails.
- Prevent unauthorized access to other users' tasks.

## 5. Application Workflow

| Step | User Action | Expected System Result |
|---|---|---|
| 1 | Register | Validate information, hash password and create user |
| 2 | Log in | Verify credentials and create a session |
| 3 | Open dashboard | Verify session and load personal tasks |
| 4 | Add task | Validate and save task under the logged-in user |
| 5 | Assign priority | Save and display Low, Medium or High priority |
| 6 | Assign due date | Validate, save and display the due date |
| 7 | View tasks | Display tasks belonging to the logged-in user |
| 8 | Identify overdue tasks | Highlight overdue tasks in red |
| 9 | Edit task | Verify ownership, validate input and update information |
| 10 | Change status | Set Pending, In Progress or Completed |
| 11 | Search tasks | Display tasks matching the search text |
| 12 | Filter tasks | Filter by status and priority |
| 13 | Sort tasks | Sort by newest, oldest, due date or priority |
| 14 | View filtered counts | Display matching task count against total tasks |
| 15 | Delete task | Verify ownership, delete task and refresh dashboard |
| 16 | View dashboard summary | Display Total, Pending, In Progress, Completed, Overdue and High Priority counts |
| 17 | Submit invalid data | Display meaningful validation errors and prevent invalid submissions |
| 18 | Refresh application | Retrieve saved tasks from SQLite |
| 19 | Verify active session | Automatically check session every 10 seconds |
| 20 | Log out | Destroy session and redirect to login |
| 21 | Access dashboard without session | Deny access and redirect to login |
| 22 | Perform API operations | Record timestamps, methods, endpoints, HTTP status codes and response times in server logs |

### Application Architecture

```text
Frontend (Live Server: HTML / CSS / JavaScript)
                 |
                 | HTTP Requests / JSON / Session Cookie
                 v
Backend (Node.js / Express.js)
                 |
                 v
Authentication / Session Validation / Task Ownership
                 |
                 v
Database (SQLite / better-sqlite3)
                 |
                 v
Backend API Response → Frontend Dashboard
```

## 6. API Endpoints

The following REST API endpoints are implemented. Base URL: `http://localhost:3000`.

| Method | Endpoint | Purpose | Authentication |
|---|---|---|---|
| GET | `/api/health` | Verify backend availability | No |
| POST | `/api/register` | Register a new user | No |
| POST | `/api/login` | Authenticate user and create session | No |
| POST | `/api/logout` | Destroy current session | Current session |
| GET | `/api/me` | Retrieve logged-in user information | Yes |
| GET | `/api/tasks` | Retrieve, search, filter, and sort personal tasks | Yes |
| POST | `/api/tasks` | Create a new task | Yes |
| PUT | `/api/tasks/:id` | Update task information or status | Yes |
| DELETE | `/api/tasks/:id` | Delete a selected task | Yes |
| GET | `/api/tasks/summary` | Retrieve six dashboard summary counts | Yes |

### Task API Query Parameters

| Parameter | Description |
|---|---|
| search | Search task information |
| status | Pending, In Progress, Completed |
| priority | Low, Medium, High |
| due_date | Filter by a specific valid date (API) |
| sort | newest, oldest, due_date, priority |

Example: `/api/tasks?status=Pending&priority=High&sort=due_date`.

### Example Task Request

```json
{
  "title": "Complete SQL Assignment",
  "description": "Review SQL joins",
  "status": "Pending",
  "priority": "High",
  "due_date": "2027-01-15"
}
```

Use a valid date appropriate to the day of testing. Due dates are optional; new task due dates must not be earlier than today's UTC date, and edited due dates must not be earlier than the task's original creation date.

### Example Dashboard Summary Response

```json
{
  "total": 8,
  "pending": 5,
  "in_progress": 1,
  "completed": 2,
  "overdue": 0,
  "high_priority": 3
}
```

The values are illustrative; actual counts depend on the current user's saved tasks.

### HTTP Response Status Codes

| Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Record created successfully |
| 204 | No Content — successful CORS preflight |
| 304 | Not Modified — cached response remains valid |
| 400 | Invalid input |
| 401 | Authentication required or invalid credentials |
| 403 | Access forbidden |
| 404 | Record not found or not owned by the authenticated user |
| 409 | Duplicate email |
| 500 | Internal server error |

## 7. Environment Configuration

Configure `.env` with the following variables:

```env
PORT=3000
SESSION_SECRET=replace_with_a_long_random_secret
```

| Variable | Purpose |
|---|---|
| PORT | Backend server port |
| SESSION_SECRET | Secret used to sign session cookies |

- Use a strong, random session secret.
- Never upload `.env` to GitHub.
- Include `.env.example` with placeholder values only.
- Exclude `node_modules/`, generated SQLite database files, and server logs using `.gitignore`.
- Never publish session secrets or private task data.
- Match backend CORS configuration to the actual frontend origin.
- Use HTTP-only session cookies.

## 8. Installation and Setup

### Prerequisites

Node.js, npm, Antigravity, Live Server, Git, and a GitHub account.

Open the project folder in Antigravity and run the following commands in the terminal.

### Clone the Existing Repository

If the project is already available locally, open the existing project folder instead.

```powershell
git clone https://github.com/thanschen/student-task-manager.git
cd student-task-manager
npm install
```

### Initialize the Project (new projects only)

For a new project without an existing `package.json`:

```bash
npm init -y
```

### Install Required Dependencies

```bash
npm install express cors better-sqlite3 bcryptjs express-session dotenv
```

For an existing project downloaded from GitHub, run:

```bash
npm install
```

### Verify Dependencies

```bash
npm list --depth=0
```

Configure `.env` using `.env.example` as a reference. Do not overwrite an existing working configuration.

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Replace placeholder values with your local settings before starting the backend.

## 9. Running the Application

### Start the Backend

Start the backend server from the project root:

```bash
node server.js
```

Backend address: `http://localhost:3000`.

Verify backend connectivity in another PowerShell terminal:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Method Get
```

### Start the Frontend

1. Open `public/index.html` in Antigravity.
2. Right-click and select **Open with Live Server**.
3. Check the actual frontend address in the browser, for example `http://localhost:8080`.
4. Keep both frontend and backend servers running.

### CORS Configuration Requirements

- The Live Server port may differ between computers. Do not hardcode a universal frontend port.
- Configure backend CORS settings to allow the exact frontend origin (protocol, hostname, and port).
- Use a consistent hostname for both servers, such as `localhost`.
- Enable credentials in backend CORS settings.
- Include `credentials: "include"` in frontend requests that use session authentication, including login.
- Do not use a wildcard origin (`*`) with credential-based requests.
- Ensure frontend and backend servers use different ports.

The reviewed backend uses `LIVE_SERVER_PORT = 8080` and derives `FRONTEND_ORIGIN` from that value. If Live Server uses a different port (such as 5500), update the equivalent setting in `server.js` and restart the backend. Confirm the API base URL in `auth.js` and `dashboard.js` matches the backend.

### Server-Side API Logging

The backend records completed HTTP requests with UTC timestamps, methods, endpoint paths, HTTP status codes, and response times in milliseconds. Do not log passwords, request bodies, or session cookies.

Stop the existing backend before starting a logging session:

```powershell
$logFile = "server-log-$(Get-Date -Format 'yyyyMMdd-HHmmss').txt"
cmd /c "node server.js 2>&1" | Tee-Object -FilePath $logFile
```

View the most recent log in a separate terminal:

```powershell
Get-ChildItem server-log*.txt |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1 |
    Get-Content -Tail 30
```

Observed API testing evidence from December 30, 2026:

| Request | HTTP status | Response time |
|---|---:|---:|
| GET /api/me | 200 | 2 ms |
| GET /api/tasks | 200 | 4 ms |
| GET /api/tasks/summary | 200 | 5 ms |
| POST /api/tasks | 201 | 17 ms |
| PUT /api/tasks/8 | 200 | 31 ms |
| DELETE /api/tasks/7 | 200 | 95 ms |
| POST /api/logout | 200 | 2 ms |

These are observed sample measurements, not performance guarantees. Repeated GET /api/me requests correspond to the automatic session checks; HTTP 304 indicates normal cache validation.

### Basic Troubleshooting

| Problem | Items to Check |
|---|---|
| Backend does not start | Dependencies, environment variables, server port |
| Port already in use | Another server using the same port |
| Failed to fetch | Backend availability and API URL |
| CORS error | Actual frontend origin and backend CORS settings |
| 401 Unauthorized | Session, cookies, and request credentials |
| Database error | Database connection and table initialization |
| Dashboard does not load | Browser console, API response, session validation |
| Filtered counts do not load | Check the count element, variables, and update function |
| Overdue styling is missing in edit mode | Check dynamic overdue CSS classes |
| Log file locked | Stop the previous logging process or use a timestamped log filename |

## 10. Git and GitHub Workflow

### Initialize Git and Create Initial Commit (new repositories only)

Verify `.gitignore` before staging files.

```bash
git init
git status
git add .
git commit -m "docs: initialize Student Task Manager project"
```

### Connect to GitHub (if no remote has been configured)

Create an empty GitHub repository named `student-task-manager`.

```bash
git branch -M main
git remote add origin https://github.com/thanschen/student-task-manager.git
git push -u origin main
```

If the repository already has an origin remote, verify it with `git remote -v` instead of adding it again.

### Create a Development Branch

```bash
git switch -c feature/authentication
```

### Save and Push Changes

After implementing the feature:

```bash
git status
git add .
git commit -m "feat: implement user authentication"
git push -u origin feature/authentication
```

### Merge Completed Features

After testing the feature branch:

```bash
git switch main
git merge feature/authentication
git push origin main
```

### Exclude Private and Generated Files

Example `.gitignore` entries:

```gitignore
.env
node_modules/
*.db
*.db-wal
*.db-shm
*.sqlite
*.sqlite-wal
*.sqlite-shm
*.sqlite3
*.sqlite3-wal
*.sqlite3-shm
server-log*.txt
*.log
dashboard-backup-*.js
```

Review staged files before committing; keep `.env.example`, `package.json`, `package-lock.json`, source files, screenshots containing test data, and README in Git. Ignoring a previously tracked file does not remove it from the Git index or earlier history.

### GitHub Submission Verification

```powershell
git status
git diff
git diff --staged
git check-ignore -v .env node_modules/ student_tasks.db server-log.txt
git ls-files -- .env node_modules/ "*.db" "*.sqlite" "*.sqlite3" "server-log*.txt"
git ls-files -- .env.example package.json package-lock.json README.md
git log -1
git fetch origin
git rev-parse HEAD
git rev-parse origin/main
```

The sensitive-file tracking check should produce no output. The required project file check should display all four filenames. On the main branch, the local and remote commit IDs should match after a successful push.

## 11. Development Phases

| Phase | Development Task | Status |
|---|---|---|
| 01 | Project planning and documentation | Completed |
| 02 | Project structure and dependency installation | Completed |
| 03 | SQLite database design and initialization | Completed |
| 04 | Express server and CORS configuration | Completed |
| 05 | Registration, login, and logout APIs | Implemented |
| 06 | Session authentication and dashboard protection | Implemented |
| 07 | Task CRUD APIs and ownership validation | Implemented |
| 08 | Registration and login frontend | Implemented |
| 09 | Task management dashboard | Completed |
| 10 | Search, filter, and dashboard summary | Completed |
| 11 | Priority management | Implemented |
| 12 | Due date and overdue management | Implemented |
| 13 | Task sorting and filtered counts | Implemented |
| 14 | Input validation | Implemented |
| 15 | Server-side API logging | Completed |
| 16 | Integration testing and troubleshooting | In progress |
| 17 | Final documentation and GitHub submission | In progress |

## 12. Testing Checklist

### Environment and Server

- [X] Verify required npm dependencies and environment variables.
- [X] Verify backend and Live Server start successfully.
- [X] Verify frontend and backend communication.
- [X] Verify CORS matches the actual frontend origin.

### Database

- [X] Verify Users and Tasks tables are created.
- [X] Verify primary and foreign key relationships.
- [X] Verify duplicate emails are rejected.
- [X] Verify data remains available after restarting the server.

### Authentication

- [X] Register a new user successfully.
- [X] Reject invalid registration information.
- [X] Verify passwords are stored as hashes.
- [X] Log in with valid credentials and reject incorrect credentials.
- [X] Verify session authentication.
- [X] Redirect unauthenticated dashboard visitors to login.
- [X] Reject unauthenticated requests to protected APIs.
- [X] Log out and destroy the session.

### Task Management and Dashboard

- [X] Create, view, edit, and delete personal tasks.
- [X] Verify Pending, In Progress, and Completed statuses.
- [X] Verify Low, Medium, and High priorities.
- [X] Verify due date creation and editing.
- [X] Verify overdue task identification and edit-mode formatting.
- [X] Reject empty task titles, invalid statuses, invalid priorities, and invalid calendar dates.
- [X] Verify search and combined filtering.
- [X] Verify all four sorting options.
- [X] Verify filtered task counts.
- [X] Display logged-in student information.
- [X] Verify all six dashboard summary counts and their updates after task changes.
- [X] Verify saved tasks persist after refresh.
- [X] Verify responsive layout.

### Server Logging and Session Protection

- [X] Verify server startup logs.
- [X] Verify API methods, endpoint paths, HTTP response status codes, and response-time logging.
- [X] Verify automatic session checks.
- [X] Verify redirection when the backend is unavailable.
- [X] Verify protected operations are rejected after logout.

### Security and Data Ownership

- [X] Create two separate test user accounts.
- [X] Verify User A cannot view, edit, or delete User B's tasks.
- [X] Verify task ownership is determined by the session.
- [X] Verify database queries use prepared statements.
- [X] Verify API responses do not expose password hashes.
- [X] Verify `.env` is excluded from GitHub.

### Final Submission

- [X ] Complete and verify all required features.
- [X] Resolve identified errors.
- [X] Review project folder structure and README.md.
- [X] Capture screenshots, API test responses, and server logs for submission.
- [X] Verify no sensitive or generated files are tracked.
- [X] Commit and push final changes to GitHub; verify the remote commit ID.

The checklist is intended for recording individual test results. Mark an item complete only after successfully verifying it. Recorded server logs confirm successful CRUD, summary and logout requests, and the filtered count correction was confirmed in the running application. Additional security and negative tests should have their own evidence.

## 13. Expected Learning Outcomes

- Full-stack development and frontend/backend integration.
- REST APIs, SQLite, and CRUD operations.
- Authentication, session management, and data security.
- CORS configuration, testing, and debugging.
- Git, GitHub, and AI-assisted development using Antigravity.

## 14. Project Status and Scope

This project implements a full-stack Student Task Manager with session-based authentication, SQLite database storage, task CRUD operations, priority management, due dates, overdue tracking, search, filtering, sorting, dynamic dashboard counts, input validation, and server-side API logging.

Core application workflows have been exercised using the frontend application, PowerShell API requests, and backend server logs. Remaining verification and submission activities are tracked in the testing checklist.

The project is intended for local development and educational purposes. Production deployment and production-grade session storage are outside the current scope.
