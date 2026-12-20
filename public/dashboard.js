// Backend API base URL
const API_BASE_URL = "http://localhost:3000";

// Get DOM elements from dashboard.html
const userNameEl = document.getElementById("userName");
const logoutBtn = document.getElementById("logoutBtn");
const dashboardMessage = document.getElementById("dashboardMessage");

const totalTasksCount = document.getElementById("totalTasksCount");
const pendingTasksCount = document.getElementById("pendingTasksCount");
const inProgressTasksCount = document.getElementById("inProgressTasksCount");
const completedTasksCount = document.getElementById("completedTasksCount");

const addTaskForm = document.getElementById("addTaskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const addTaskBtn = document.getElementById("addTaskBtn");

const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const emptyTasksMessage = document.getElementById("emptyTasksMessage");
const taskListEl = document.getElementById("taskList");

// Store all tasks loaded from the backend
let allTasks = [];

// Show a feedback message in #dashboardMessage
function showDashboardMessage(message, type) {
  dashboardMessage.textContent = message;
  dashboardMessage.classList.remove("hidden", "success", "error");
  dashboardMessage.classList.add(type);
}

// Hide and clear #dashboardMessage
function hideDashboardMessage() {
  dashboardMessage.textContent = "";
  dashboardMessage.classList.add("hidden");
  dashboardMessage.classList.remove("success", "error");
}

// Map a task status to existing CSS classes in style.css
function getStatusClasses(status) {
  if (status === "In Progress") {
    return {
      cardClass: "status-card-in-progress",
      badgeClass: "status-in-progress",
    };
  }
  if (status === "Completed") {
    return {
      cardClass: "status-card-completed",
      badgeClass: "status-completed",
    };
  }
  return {
    cardClass: "status-card-pending",
    badgeClass: "status-pending",
  };
}

// Format SQLite UTC timestamp (YYYY-MM-DD HH:MM:SS) for readable display
function formatCreatedDate(dateString) {
  if (!dateString) {
    return "Unknown date";
  }

  const parsedDate = new Date(dateString.replace(" ", "T") + "Z");
  if (Number.isNaN(parsedDate.getTime())) {
    return dateString;
  }

  return parsedDate.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// 1. Check whether the user has an active session
async function checkSession() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/me`, {
      method: "GET",
      credentials: "include",
    });

    if (response.status === 401 || !response.ok) {
      window.location.href = "index.html";
      return false;
    }

    const data = await response.json();
    if (data.user && data.user.name) {
      userNameEl.textContent = data.user.name;
    }
    return true;
  } catch (error) {
    console.error("Session check error:", error);
    showDashboardMessage(
      "Unable to verify your session. Please ensure the backend server is running.",
      "error"
    );
    return false;
  }
}

// 7. Update the four dashboard summary count cards
function updateSummaryCounts(tasks) {
  const total = tasks.length;
  let pending = 0;
  let inProgress = 0;
  let completed = 0;

  for (const task of tasks) {
    if (task.status === "Pending") {
      pending += 1;
    } else if (task.status === "In Progress") {
      inProgress += 1;
    } else if (task.status === "Completed") {
      completed += 1;
    }
  }

  totalTasksCount.textContent = String(total);
  pendingTasksCount.textContent = String(pending);
  inProgressTasksCount.textContent = String(inProgress);
  completedTasksCount.textContent = String(completed);
}

// Build an inline edit form inside a task card so the user can edit title, description, and status
function openEditForm(cardElement, task) {
  cardElement.textContent = "";

  const form = document.createElement("form");
  form.className = "task-form";
  form.style.width = "100%";

  // Title field
  const titleGroup = document.createElement("div");
  titleGroup.className = "form-group";
  const titleLabel = document.createElement("label");
  titleLabel.textContent = "Task Title";
  const titleInput = document.createElement("input");
  titleInput.type = "text";
  titleInput.value = task.title;
  titleInput.required = true;
  titleGroup.append(titleLabel, titleInput);

  // Description field
  const descGroup = document.createElement("div");
  descGroup.className = "form-group";
  const descLabel = document.createElement("label");
  descLabel.textContent = "Description";
  const descInput = document.createElement("textarea");
  descInput.rows = 2;
  descInput.value = task.description || "";
  descGroup.append(descLabel, descInput);

  // Status dropdown
  const statusGroup = document.createElement("div");
  statusGroup.className = "form-group";
  const statusLabel = document.createElement("label");
  statusLabel.textContent = "Status";
  const statusSelect = document.createElement("select");

  const allowedStatuses = ["Pending", "In Progress", "Completed"];
  for (const statusOption of allowedStatuses) {
    const option = document.createElement("option");
    option.value = statusOption;
    option.textContent = statusOption;
    if (task.status === statusOption) {
      option.selected = true;
    }
    statusSelect.appendChild(option);
  }
  statusGroup.append(statusLabel, statusSelect);

  // Save and Cancel buttons
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "task-actions";

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.className = "btn btn-primary btn-sm";
  saveBtn.textContent = "Save";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-secondary btn-sm";
  cancelBtn.textContent = "Cancel";

  cancelBtn.addEventListener("click", () => {
    renderTasks();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const updatedTitle = titleInput.value.trim();
    const updatedDescription = descInput.value.trim();
    const updatedStatus = statusSelect.value;

    if (!updatedTitle) {
      showDashboardMessage("Task title cannot be empty.", "error");
      return;
    }

    saveBtn.disabled = true;
    await updateTask(task.id, {
      title: updatedTitle,
      description: updatedDescription,
      status: updatedStatus,
    });
    saveBtn.disabled = false;
  });

  actionsDiv.append(saveBtn, cancelBtn);
  form.append(titleGroup, descGroup, statusGroup, actionsDiv);
  cardElement.appendChild(form);
}

// Create a safe DOM element for a single task card
function createTaskCard(task) {
  const { cardClass, badgeClass } = getStatusClasses(task.status);

  const card = document.createElement("article");
  card.className = `task-card ${cardClass}`;

  const mainDiv = document.createElement("div");
  mainDiv.className = "task-main";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";

  const titleHeading = document.createElement("h3");
  titleHeading.className = "task-title";
  titleHeading.textContent = task.title;

  const statusBadge = document.createElement("span");
  statusBadge.className = `status-badge ${badgeClass}`;
  statusBadge.textContent = task.status;

  titleRow.append(titleHeading, statusBadge);

  const descParagraph = document.createElement("p");
  descParagraph.className = "task-description";
  descParagraph.textContent = task.description || "No description provided.";

  const dateParagraph = document.createElement("p");
  dateParagraph.className = "task-description";
  dateParagraph.textContent = `Created: ${formatCreatedDate(task.created_at)}`;

  mainDiv.append(titleRow, descParagraph, dateParagraph);

  // Edit and Delete buttons
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "btn btn-secondary btn-sm btn-edit";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => {
    openEditForm(card, task);
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn btn-danger btn-sm btn-delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => {
    deleteTask(task.id, task.title);
  });

  actionsDiv.append(editBtn, deleteBtn);
  card.append(mainDiv, actionsDiv);

  return card;
}

// 6. Filter tasks by search text and status, then render them in #taskList
function renderTasks() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;

  const filteredTasks = allTasks.filter((task) => {
    const matchesStatus =
      selectedStatus === "All" || task.status === selectedStatus;

    const titleText = (task.title || "").toLowerCase();
    const descriptionText = (task.description || "").toLowerCase();
    const matchesSearch =
      !searchTerm ||
      titleText.includes(searchTerm) ||
      descriptionText.includes(searchTerm);

    return matchesStatus && matchesSearch;
  });

  // Clear existing task cards safely
  taskListEl.textContent = "";

  if (filteredTasks.length === 0) {
    emptyTasksMessage.textContent =
      allTasks.length === 0
        ? "No tasks found. Add a task above to get started."
        : "No tasks match your search or filter.";
    emptyTasksMessage.classList.remove("hidden");
    return;
  }

  emptyTasksMessage.classList.add("hidden");

  for (const task of filteredTasks) {
    const card = createTaskCard(task);
    taskListEl.appendChild(card);
  }
}

// 2. Load all tasks for the logged-in user from GET /api/tasks
async function loadTasks() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/tasks`, {
      method: "GET",
      credentials: "include",
    });

    if (response.status === 401) {
      window.location.href = "index.html";
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      showDashboardMessage(data.message || "Failed to load tasks.", "error");
      return;
    }

    allTasks = Array.isArray(data) ? data : [];
    updateSummaryCounts(allTasks);
    renderTasks();
  } catch (error) {
    console.error("Load tasks error:", error);
    showDashboardMessage(
      "Unable to load tasks. Please check your connection.",
      "error"
    );
  }
}

// 3. Add a new task using POST /api/tasks
addTaskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideDashboardMessage();

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();

  if (!title) {
    showDashboardMessage("Please enter a task title.", "error");
    return;
  }

  addTaskBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/tasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ title, description }),
    });

    if (response.status === 401) {
      window.location.href = "index.html";
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      showDashboardMessage(data.message || "Failed to create task.", "error");
      return;
    }

    addTaskForm.reset();
    showDashboardMessage("Task added successfully.", "success");
    await loadTasks();
  } catch (error) {
    console.error("Add task error:", error);
    showDashboardMessage(
      "Unable to add task. Please check your connection.",
      "error"
    );
  } finally {
    addTaskBtn.disabled = false;
  }
});

// 4. Update a task using PUT /api/tasks/:id
async function updateTask(taskId, updatedData) {
  hideDashboardMessage();

  try {
    const response = await fetch(`${API_BASE_URL}/api/tasks/${taskId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        title: updatedData.title,
        description: updatedData.description,
        status: updatedData.status,
      }),
    });

    if (response.status === 401) {
      window.location.href = "index.html";
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      showDashboardMessage(data.message || "Failed to update task.", "error");
      return;
    }

    showDashboardMessage("Task updated successfully.", "success");
    await loadTasks();
  } catch (error) {
    console.error("Update task error:", error);
    showDashboardMessage(
      "Unable to update task. Please check your connection.",
      "error"
    );
  }
}

// 5. Delete a task using DELETE /api/tasks/:id
async function deleteTask(taskId, taskTitle) {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${taskTitle}"?`
  );
  if (!confirmed) {
    return;
  }

  hideDashboardMessage();

  try {
    const response = await fetch(`${API_BASE_URL}/api/tasks/${taskId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (response.status === 401) {
      window.location.href = "index.html";
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      showDashboardMessage(data.message || "Failed to delete task.", "error");
      return;
    }

    showDashboardMessage("Task deleted successfully.", "success");
    await loadTasks();
  } catch (error) {
    console.error("Delete task error:", error);
    showDashboardMessage(
      "Unable to delete task. Please check your connection.",
      "error"
    );
  }
}

// 8. Log out the current user using POST /api/logout
logoutBtn.addEventListener("click", async () => {
  hideDashboardMessage();

  try {
    const response = await fetch(`${API_BASE_URL}/api/logout`, {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      const data = await response.json();
      showDashboardMessage(data.message || "Failed to log out.", "error");
      return;
    }

    window.location.href = "index.html";
  } catch (error) {
    console.error("Logout error:", error);
    showDashboardMessage(
      "Unable to log out. Please check your connection.",
      "error"
    );
  }
});

// Re-render whenever search text or status filter changes
searchInput.addEventListener("input", renderTasks);
statusFilter.addEventListener("change", renderTasks);

// Initialize dashboard when the page finishes loading
document.addEventListener("DOMContentLoaded", async () => {
  const isLoggedIn = await checkSession();
  if (isLoggedIn) {
    await loadTasks();
  }
});
