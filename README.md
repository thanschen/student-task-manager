# Student Task Manager

## 1. Project Overview

Student Task Manager is a full-stack web application designed to help students organize and manage their personal tasks through a protected dashboard.

**Project status: Planned — not yet implemented or tested.**

### Planned Features

- User registration, login, and logout.
- Secure password hashing and session-based authentication.
- Protected dashboard.
- Add, view, edit, and delete tasks (CRUD).
- Mark tasks as pending or completed.
- Search and filter tasks.
- Dashboard summary showing total, pending, and completed tasks.
- Secure task ownership: students can only access their own tasks.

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
├── db.js
├── server.js
├── .env
├── .env.example
├── .gitignore
├── README.md
├── package.json
└── package-lock.json
```

All frontend files must remain directly inside `public`.

| File | Purpose |
|---|---|
| `public/index.html` | Registration and login page |
| `public/dashboard.html` | Student task management dashboard |
| `public/style.css` | Shared frontend styling |
| `public/auth.js` | Registration and login functionality |
| `public/dashboard.js` | Task management and dashboard functionality |
| `db.js` | Database connection and table initialization |
| `server.js` | Express server, authentication, and API endpoints |
| `.env` | Private environment configuration |
| `.env.example` | Example environment configuration |
| `.gitignore` | Files excluded from Git |
| `README.md` | Project documentation |
| `package.json` | Project configuration and dependencies |
| `package-lock.json` | Exact dependency versions |

## 4. Database Design

The application will use SQLite with two related tables.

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
| status | TEXT | Default: pending |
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
                               created_at

        One-to-Many Relationship (1:N)
```

One user can have multiple tasks. Each task belongs to only one user.

### Data Security Requirements

- Hash passwords with bcryptjs before storage.
- Identify the logged-in user through the session, not a frontend-supplied `user_id`.
- Verify task ownership for every protected database operation.
- Allow only `pending` and `completed` task statuses.
- Enable SQLite foreign key enforcement and use prepared statements.
- Never return password hashes in API responses.

## 5. Application Workflow

| Step | User Action | Expected System Result |
|---|---|---|
| 1 | Register | Validate information, hash password, and create user |
| 2 | Log in | Verify credentials and create a session |
| 3 | Open dashboard | Verify session and load personal tasks |
| 4 | Add task | Save task under the logged-in user |
| 5 | View tasks | Display personal tasks |
| 6 | Edit task | Verify ownership and update information |
| 7 | Change status | Mark task pending or completed |
| 8 | Search or filter | Display matching personal tasks |
| 9 | Delete task | Verify ownership and remove task |
| 10 | View summary | Display total, pending, and completed counts |
| 11 | Log out | Destroy session and return to login page |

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

All endpoints are planned.

| Method | Endpoint | Purpose | Authentication |
|---|---|---|---|
| POST | `/api/register` | Register a new user | No |
| POST | `/api/login` | Authenticate user and create session | No |
| POST | `/api/logout` | Destroy current session | Yes |
| GET | `/api/me` | Retrieve logged-in user information | Yes |
| GET | `/api/tasks` | Retrieve personal tasks | Yes |
| POST | `/api/tasks` | Create a new task | Yes |
| PUT | `/api/tasks/:id` | Update task information or status | Yes |
| DELETE | `/api/tasks/:id` | Delete a selected task | Yes |

### HTTP Response Status Codes

| Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Record created successfully |
| 400 | Invalid input |
| 401 | Authentication required or invalid credentials |
| 403 | Access forbidden |
| 404 | Record not found |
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
- Exclude `node_modules/` and generated SQLite database files using `.gitignore`.
- Use HTTP-only session cookies.

## 8. Installation and Setup

### Prerequisites

Node.js, npm, Antigravity, Live Server, Git, and a GitHub account.

Open the project folder in Antigravity and run the following commands in the terminal.

### Initialize the Project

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

Configure `.env` using `.env.example` as a reference.

## 9. Running the Application

### Start the Backend

After the backend is implemented, run from the project root:

```bash
node server.js
```

Planned backend address: `http://localhost:3000`.

### Start the Frontend

1. Open `public/index.html` in Antigravity.
2. Right-click and select **Open with Live Server**.
3. Check the actual frontend address in the browser.
4. Keep both frontend and backend servers running.

### CORS Configuration Requirements

- The Live Server port may differ between computers. Do not hardcode a universal frontend port.
- Configure backend CORS settings to allow the exact frontend origin (protocol, hostname, and port).
- Use a consistent hostname for both servers, such as `localhost`.
- Enable credentials in backend CORS settings.
- Include `credentials: "include"` in frontend requests that use session authentication, including login.
- Do not use a wildcard origin (`*`) with credential-based requests.
- Ensure frontend and backend servers use different ports.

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

## 10. Git and GitHub Workflow

### Initialize Git and Create Initial Commit

Verify `.gitignore` before staging files.

```bash
git init
git status
git add .
git commit -m "docs: initialize Student Task Manager project"
```

### Connect to GitHub

Create an empty GitHub repository named `student-task-manager`.

```bash
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/student-task-manager.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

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

## 11. Development Phases

| Phase | Development Task | Status |
|---|---|---|
| 01 | Project planning and documentation | Planned |
| 02 | Project structure and dependency installation | Planned |
| 03 | SQLite database design and initialization | Planned |
| 04 | Express server and CORS configuration | Planned |
| 05 | Registration, login, and logout APIs | Planned |
| 06 | Session authentication and dashboard protection | Planned |
| 07 | Task CRUD APIs and ownership validation | Planned |
| 08 | Registration and login frontend | Planned |
| 09 | Task management dashboard | Planned |
| 10 | Search, filter, and dashboard summary | Planned |
| 11 | Integration testing and troubleshooting | Planned |
| 12 | Final documentation and GitHub submission | Planned |

## 12. Testing Checklist

### Environment and Server

- [ ] Verify required npm dependencies and environment variables.
- [ ] Verify backend and Live Server start successfully.
- [ ] Verify frontend and backend communication.
- [ ] Verify CORS matches the actual frontend origin.

### Database

- [ ] Verify Users and Tasks tables are created.
- [ ] Verify primary and foreign key relationships.
- [ ] Verify duplicate emails are rejected.
- [ ] Verify data remains available after restarting the server.

### Authentication

- [ ] Register a new user successfully.
- [ ] Reject invalid registration information.
- [ ] Verify passwords are stored as hashes.
- [ ] Log in with valid credentials and reject incorrect credentials.
- [ ] Verify session authentication.
- [ ] Redirect unauthenticated dashboard visitors to login.
- [ ] Reject unauthenticated requests to protected APIs.
- [ ] Log out and destroy the session.

### Task Management and Dashboard

- [ ] Create, view, edit, and delete personal tasks.
- [ ] Change task status to pending or completed.
- [ ] Reject empty task titles and invalid statuses.
- [ ] Search and filter tasks.
- [ ] Display logged-in student information.
- [ ] Display and update total, pending, and completed task counts.
- [ ] Verify responsive layout.

### Security and Data Ownership

- [ ] Create two separate test user accounts.
- [ ] Verify User A cannot view, edit, or delete User B's tasks.
- [ ] Verify task ownership is determined by the session.
- [ ] Verify database queries use prepared statements.
- [ ] Verify API responses do not expose password hashes.
- [ ] Verify `.env` is excluded from GitHub.

### Final Submission

- [ ] Complete all planned features.
- [ ] Resolve identified errors.
- [ ] Review project folder structure and README.md.
- [ ] Commit and push final changes to GitHub.

## 13. Expected Learning Outcomes

- Full-stack development and frontend/backend integration.
- REST APIs, SQLite, and CRUD operations.
- Authentication, session management, and data security.
- CORS configuration, testing, and debugging.
- Git, GitHub, and AI-assisted development using Antigravity.

## 14. Project Status and Scope

This README describes planned functionality. No application features are represented as completed or tested. Search, filtering, and dashboard summary calculations are planned to use the existing frontend and task API without additional endpoints or technologies. The project is intended for local development; production deployment and production-grade session storage are outside the current scope.
