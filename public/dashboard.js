// Backend API base URL
const API_BASE_URL = "http://localhost:3000";

// Allowed values matching backend validation
const ALLOWED_STATUSES = ["Pending", "In Progress", "Completed"];
const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];

// Get DOM elements from dashboard.html
const userNameEl = document.getElementById("userName");
const logoutBtn = document.getElementById("logoutBtn");
const dashboardMessage = document.getElementById("dashboardMessage");

// Six summary card elements
const totalTasksCount = document.getElementById("totalTasksCount");
const pendingTasksCount = document.getElementById("pendingTasksCount");
const inProgressTasksCount = document.getElementById("inProgressTasksCount");
const completedTasksCount = document.getElementById("completedTasksCount");
const overdueTasksCount = document.getElementById("overdueTasksCount");
const highPriorityTasksCount = document.getElementById("highPriorityTasksCount");

// Add task form elements
const addTaskForm = document.getElementById("addTaskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const taskPrioritySelect = document.getElementById("taskPriority");
const taskDueDateInput = document.getElementById("taskDueDate");
const taskStatusSelect = document.getElementById("taskStatus");
const addTaskBtn = document.getElementById("addTaskBtn");

// Search, filter, sort, and list elements
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");
const priorityFilter = document.getElementById("priorityFilter");
const sortSelect = document.getElementById("sortSelect");
const emptyTasksMessage = document.getElementById("emptyTasksMessage");
const taskListEl = document.getElementById("taskList");

// Filtered task count element and variables
const filteredTaskCountEl = document.getElementById("filteredTaskCount");

let filteredTaskCount = null;
let dashboardTotalCount = null;

// Update filtered task count
function updateFilteredTaskCount() {
  if (filteredTaskCountEl &&
      filteredTaskCount !== null &&
      dashboardTotalCount !== null) {
    filteredTaskCountEl.textContent =
      `Showing ${filteredTaskCount} of ${dashboardTotalCount} tasks`;
  }
}

let searchDebounceTimer = null;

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

// Return today's UTC date in YYYY-MM-DD format (matches backend UTC convention)
/*function getTodayDateLocal() {
  return new Date().toISOString().slice(0, 10);
}
*/
function getTodayDateLocal(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Validate an optional YYYY-MM-DD date string against a minimum date
function validateDueDateInput(dateStr, minDate) {
  if (!dateStr) {
    return { valid: true, value: null };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return {
      valid: false,
      message: "Due date must be a valid date in YYYY-MM-DD format.",
    };
  }

  const [year, month, day] = dateStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const isValidCalendarDate =
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day;

  if (!isValidCalendarDate) {
    return {
      valid: false,
      message: "Due date must be a valid calendar date.",
    };
  }

  if (minDate && dateStr < minDate) {
    return {
      valid: false,
      message: `Due date cannot be earlier than ${minDate}.`,
    };
  }

  return { valid: true, value: dateStr };
}

// Map task status to existing CSS classes in style.css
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

// Map task priority to CSS badge classes
function getPriorityBadgeClass(priority) {
  if (priority === "High") {
    return "priority-high";
  }
  if (priority === "Low") {
    return "priority-low";
  }
  return "priority-medium";
}

// Format a YYYY-MM-DD due date string cleanly without timezone day-shift
function formatDueDate(dueDate) {
  if (!dueDate) {
    return "Not set";
  }

  const parsedDate = new Date(`${dueDate}T00:00:00Z`);
  if (Number.isNaN(parsedDate.getTime())) {
    return dueDate;
  }

  return parsedDate.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// Format SQLite UTC timestamp (YYYY-MM-DD HH:MM:SS) for display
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

// Check whether a task is overdue (uses backend flag or calculates from due_date & status)
function isTaskOverdue(task) {
  if (typeof task.is_overdue === "boolean") {
    return task.is_overdue;
  }
  const todayLocal = getTodayDateLocal();
  return Boolean(
    task.due_date && task.due_date < todayLocal && task.status !== "Completed"
  );
}

// Check whether the user has an active session via GET /api/me

/*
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

*/


// Verify active user session
async function checkSession() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/me`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    // Redirect if the session is invalid or expired
    if (!response.ok) {
      window.location.replace("index.html");
      return false;
    }

    const data = await response.json();

    // Redirect if no authenticated user exists
    if (!data.user) {
      window.location.replace("index.html");
      return false;
    }

    userNameEl.textContent = data.user.name || "Student";

    return true;

  } catch (error) {
    console.error("Session check error:", error);

    // Redirect if the backend server is unavailable
    window.location.replace("index.html");
    return false;
  }
}

// Load all six summary counts from GET /api/tasks/summary
async function loadSummary() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/tasks/summary`, {
      method: "GET",
      credentials: "include",
    });

    if (response.status === 401) {
      window.location.href = "index.html";
      return;
    }

    const data = await response.json();
    if (!response.ok) {
      showDashboardMessage(
        data.message || "Failed to load summary counts.",
        "error"
      );
      return;
    }

    totalTasksCount.textContent = String(data.total ?? 0);
	dashboardTotalCount = Number(data.total ?? 0);
	updateFilteredTaskCount();
    pendingTasksCount.textContent = String(data.pending ?? 0);
    inProgressTasksCount.textContent = String(data.in_progress ?? 0);
    completedTasksCount.textContent = String(data.completed ?? 0);
    overdueTasksCount.textContent = String(data.overdue ?? 0);
    highPriorityTasksCount.textContent = String(data.high_priority ?? 0);
  } catch (error) {
    console.error("Load summary error:", error);
    showDashboardMessage(
      "Unable to load dashboard summary counts.",
      "error"
    );
  }
}

// Build an inline edit form inside a task card with title, description, status, priority, and due_date
/*
function openEditForm(cardElement, task) {
  cardElement.textContent = "";
  cardElement.classList.remove("task-card-overdue");
*/

function openEditForm(cardElement, task) {
  cardElement.textContent = "";
  cardElement.classList.toggle("task-card-overdue", isTaskOverdue(task));

  const form = document.createElement("form");
  form.className = "task-form task-edit-form";
  form.noValidate = true;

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
  descLabel.textContent = "Description (Optional)";
  const descInput = document.createElement("textarea");
  descInput.rows = 2;
  descInput.value = task.description || "";
  descGroup.append(descLabel, descInput);

  // Priority, Due Date, and Status row
  const metaRow = document.createElement("div");
  metaRow.className = "form-row";

  // Priority dropdown
  const priorityGroup = document.createElement("div");
  priorityGroup.className = "form-group";
  const priorityLabel = document.createElement("label");
  priorityLabel.textContent = "Priority";
  const prioritySelect = document.createElement("select");

  for (const priorityOption of ALLOWED_PRIORITIES) {
    const option = document.createElement("option");
    option.value = priorityOption;
    option.textContent = priorityOption;
    if ((task.priority || "Medium") === priorityOption) {
      option.selected = true;
    }
    prioritySelect.appendChild(option);
  }
  priorityGroup.append(priorityLabel, prioritySelect);

  // Due Date picker
  const dueDateGroup = document.createElement("div");
  dueDateGroup.className = "form-group";
  const dueDateLabel = document.createElement("label");
  dueDateLabel.textContent = "Due Date (Optional)";
  const dueDateInput = document.createElement("input");
  dueDateInput.type = "date";
  dueDateInput.value = task.due_date || "";
  if (task.created_at) {
    dueDateInput.min = getTodayDateLocal(
  new Date(task.created_at.replace(" ", "T") + "Z")
);
  }
  dueDateGroup.append(dueDateLabel, dueDateInput);

  // Status dropdown
  const statusGroup = document.createElement("div");
  statusGroup.className = "form-group";
  const statusLabel = document.createElement("label");
  statusLabel.textContent = "Status";
  const statusSelect = document.createElement("select");

  for (const statusOption of ALLOWED_STATUSES) {
    const option = document.createElement("option");
    option.value = statusOption;
    option.textContent = statusOption;
    if (task.status === statusOption) {
      option.selected = true;
    }
    statusSelect.appendChild(option);
  }
  statusGroup.append(statusLabel, statusSelect);

  metaRow.append(priorityGroup, dueDateGroup, statusGroup);

  // Update overdue formatting while editing
  function updateOverdueFormatting() {
    const isOverdue = Boolean(
      dueDateInput.value &&
      dueDateInput.value < getTodayDateLocal() &&
      statusSelect.value !== "Completed"
    );

    cardElement.classList.toggle("task-card-overdue", isOverdue);

    dueDateLabel.classList.toggle("task-meta-overdue", isOverdue);

    dueDateInput.classList.toggle("task-meta-overdue", isOverdue);

    dueDateLabel.textContent = isOverdue
      ? "Due Date (Overdue)"
      : "Due Date (Optional)";
  }

  // Update formatting when due date or status changes
  dueDateInput.addEventListener("change", updateOverdueFormatting);
  statusSelect.addEventListener("change", updateOverdueFormatting);

  // Apply formatting when the edit form opens
  updateOverdueFormatting();




  // Save and Cancel buttons
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "task-actions";

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.className = "btn btn-primary btn-sm";
  saveBtn.textContent = "Save Changes";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-secondary btn-sm";
  cancelBtn.textContent = "Cancel";

  cancelBtn.addEventListener("click", () => {
    hideDashboardMessage();
    loadTasks();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideDashboardMessage();

    const updatedTitle = titleInput.value.trim();
    const updatedDescription = descInput.value.trim();
    const updatedStatus = statusSelect.value;
    const updatedPriority = prioritySelect.value;
    const rawDueDate = dueDateInput.value.trim();

    if (!updatedTitle) {
      showDashboardMessage("Task title cannot be empty.", "error");
      return;
    }

    if (!ALLOWED_PRIORITIES.includes(updatedPriority)) {
      showDashboardMessage("Priority must be Low, Medium, or High.", "error");
      return;
    }

    if (!ALLOWED_STATUSES.includes(updatedStatus)) {
      showDashboardMessage(
        "Status must be Pending, In Progress, or Completed.",
        "error"
      );
      return;
    }
    /*
        const creationDate = task.created_at ? getTodayDateLocal(
  new Date(task.created_at.replace(" ", "T") + "Z")
) : null;
        const dueDateCheck = validateDueDateInput(rawDueDate, creationDate);
        if (!dueDateCheck.valid) {
          showDashboardMessage(dueDateCheck.message, "error");
          return;
        }
    
    */
    // Check invalid or incomplete due date
    if (dueDateInput.validity.badInput) {
      showDashboardMessage(
        "Please enter a valid calendar date.",
        "error"
      );
      dueDateInput.focus();
      return;
    }

    const creationDate = task.created_at ? getTodayDateLocal(
  new Date(task.created_at.replace(" ", "T") + "Z")
) : null;
    const dueDateCheck = validateDueDateInput(rawDueDate, creationDate);

    if (!dueDateCheck.valid) {
      showDashboardMessage(dueDateCheck.message, "error");
      dueDateInput.focus();
      return;
    }



    saveBtn.disabled = true;
    await updateTask(task.id, {
      title: updatedTitle,
      description: updatedDescription,
      status: updatedStatus,
      priority: updatedPriority,
      due_date: dueDateCheck.value,
    });
    saveBtn.disabled = false;
  });

  actionsDiv.append(saveBtn, cancelBtn);
  form.append(titleGroup, descGroup, metaRow, actionsDiv);
  cardElement.appendChild(form);
}

// Create a safe DOM element for a single task card
function createTaskCard(task) {
  const { cardClass, badgeClass } = getStatusClasses(task.status);
  const priorityValue = task.priority || "Medium";
  const overdue = isTaskOverdue(task);

  const card = document.createElement("article");
  card.className = `task-card ${cardClass}`;
  if (overdue) {
    card.classList.add("task-card-overdue");
  }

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

  const priorityBadge = document.createElement("span");
  priorityBadge.className = `priority-badge ${getPriorityBadgeClass(priorityValue)}`;
  priorityBadge.textContent = `${priorityValue} Priority`;

  titleRow.append(titleHeading, statusBadge, priorityBadge);

  if (overdue) {
    const overdueBadge = document.createElement("span");
    overdueBadge.className = "overdue-badge";
    overdueBadge.textContent = "Overdue";
    titleRow.appendChild(overdueBadge);
  }

  const descParagraph = document.createElement("p");
  descParagraph.className = "task-description";
  descParagraph.textContent = task.description || "No description provided.";

  const metaRow = document.createElement("div");
  metaRow.className = "task-meta-row";

  const dueSpan = document.createElement("span");
  dueSpan.className = overdue
    ? "task-meta-item task-meta-overdue"
    : "task-meta-item";
  dueSpan.textContent = `Due: ${formatDueDate(task.due_date)}`;

  const createdSpan = document.createElement("span");
  createdSpan.className = "task-meta-item";
  createdSpan.textContent = `Created: ${formatCreatedDate(task.created_at)}`;

  metaRow.append(dueSpan, createdSpan);
  mainDiv.append(titleRow, descParagraph, metaRow);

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

// Render a list of task objects safely inside #taskList
function renderTasks(tasks, hasActiveFilters) {
  taskListEl.textContent = "";

  // Update the number of matching tasks
  filteredTaskCount = tasks.length;
  updateFilteredTaskCount();

  if (tasks.length === 0) {
    emptyTasksMessage.textContent = hasActiveFilters
      ? "No tasks match your search or filter criteria."
      : "No tasks found. Add a task above to get started.";
    emptyTasksMessage.classList.remove("hidden");
    return;
  }

  emptyTasksMessage.classList.add("hidden");

  for (const task of tasks) {
    const card = createTaskCard(task);
    taskListEl.appendChild(card);
  }
}

// Load tasks from GET /api/tasks with combined search, status, priority, and sort params
async function loadTasks() {
  try {
    const params = new URLSearchParams();
    const searchTerm = searchInput.value.trim();
    const selectedStatus = statusFilter.value;
    const selectedPriority = priorityFilter.value;
    const selectedSort = sortSelect.value;

    if (searchTerm) {
      params.set("search", searchTerm);
    }
    if (selectedStatus && selectedStatus !== "All") {
      params.set("status", selectedStatus);
    }
    if (selectedPriority && selectedPriority !== "All") {
      params.set("priority", selectedPriority);
    }
    if (selectedSort) {
      params.set("sort", selectedSort);
    }

    const queryString = params.toString();
    const url = queryString
      ? `${API_BASE_URL}/api/tasks?${queryString}`
      : `${API_BASE_URL}/api/tasks`;

    const response = await fetch(url, {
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

    const tasks = Array.isArray(data) ? data : [];
    const hasActiveFilters = Boolean(
      searchTerm || selectedStatus !== "All" || selectedPriority !== "All"
    );
    renderTasks(tasks, hasActiveFilters);
  } catch (error) {
    console.error("Load tasks error:", error);
    showDashboardMessage(
      "Unable to load tasks. Please check your connection.",
      "error"
    );
  }
}

// Refresh both task list and dashboard summary counts
async function refreshDashboard() {
  await Promise.all([loadTasks(), loadSummary()]);
}

// Add a new task using POST /api/tasks
addTaskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideDashboardMessage();

  const title = taskTitleInput.value.trim();
  const description = taskDescriptionInput.value.trim();
  const priority = taskPrioritySelect.value;
  const status = taskStatusSelect.value;
  const rawDueDate = taskDueDateInput.value.trim();

  if (!title) {
    showDashboardMessage("Task title cannot be empty.", "error");
    return;
  }

  if (!ALLOWED_PRIORITIES.includes(priority)) {
    showDashboardMessage("Priority must be Low, Medium, or High.", "error");
    return;
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    showDashboardMessage(
      "Status must be Pending, In Progress, or Completed.",
      "error"
    );
    return;
  }

  /*
  const dueDateCheck = validateDueDateInput(rawDueDate, getTodayDateLocal());
  if (!dueDateCheck.valid) {
    showDashboardMessage(dueDateCheck.message, "error");
    return;
  }
  */
  // Check invalid or incomplete due date
  if (taskDueDateInput.validity.badInput) {
    showDashboardMessage(
      "Please enter a valid calendar date.",
      "error"
    );
    taskDueDateInput.focus();
    return;
  }

  const dueDateCheck = validateDueDateInput(rawDueDate, getTodayDateLocal());

  if (!dueDateCheck.valid) {
    showDashboardMessage(dueDateCheck.message, "error");
    taskDueDateInput.focus();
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
      body: JSON.stringify({
        title,
        description,
        priority,
        status,
        due_date: dueDateCheck.value,
      }),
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
    taskPrioritySelect.value = "Medium";
    taskStatusSelect.value = "Pending";
    showDashboardMessage("Task added successfully.", "success");
    await refreshDashboard();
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

// Update a task using PUT /api/tasks/:id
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
        priority: updatedData.priority,
        due_date: updatedData.due_date,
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
    await refreshDashboard();
  } catch (error) {
    console.error("Update task error:", error);
    showDashboardMessage(
      "Unable to update task. Please check your connection.",
      "error"
    );
  }
}

// Delete a task using DELETE /api/tasks/:id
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
    await refreshDashboard();
  } catch (error) {
    console.error("Delete task error:", error);
    showDashboardMessage(
      "Unable to delete task. Please check your connection.",
      "error"
    );
  }
}

// Log out the current user using POST /api/logout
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

// Reload tasks whenever search, filters, or sort order change

/*
searchInput.addEventListener("input", () => {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    loadTasks();
  }, 200);
});

statusFilter.addEventListener("change", loadTasks);
priorityFilter.addEventListener("change", loadTasks);
sortSelect.addEventListener("change", loadTasks);
*/

// Reload tasks whenever search, filters, or sort order change
searchInput.addEventListener("input", () => {
  hideDashboardMessage();

  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    loadTasks();
  }, 200);
});

statusFilter.addEventListener("change", () => {
  hideDashboardMessage();
  loadTasks();
});

priorityFilter.addEventListener("change", () => {
  hideDashboardMessage();
  loadTasks();
});

sortSelect.addEventListener("change", () => {
  hideDashboardMessage();
  loadTasks();
});



// Initialize dashboard when the page finishes loading
/*
document.addEventListener("DOMContentLoaded", async () => {
  // Prevent picking past dates in Add Task date input (matches UTC creation date)
  taskDueDateInput.min = getTodayDateLocal();

  const isLoggedIn = await checkSession();
  if (isLoggedIn) {
    await refreshDashboard();
  }
});
*/

// Initialize the protected dashboard
document.addEventListener("DOMContentLoaded", async () => {
  taskDueDateInput.min = getTodayDateLocal();

  const isLoggedIn = await checkSession();

  if (!isLoggedIn) {
    return;
  }

  // Show dashboard only after successful authentication
  document.body.style.visibility = "visible";

  await refreshDashboard();

  // Recheck session and backend connection every 10 seconds
  setInterval(checkSession, 10000);
});
