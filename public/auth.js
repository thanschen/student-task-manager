// Backend API base URL
const API_BASE_URL = "http://localhost:3000";

// Get DOM elements from index.html
const showLoginBtn = document.getElementById("showLoginBtn");
const showRegisterBtn = document.getElementById("showRegisterBtn");
const authMessage = document.getElementById("authMessage");

const loginForm = document.getElementById("loginForm");
const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");
const loginSubmitBtn = document.getElementById("loginSubmitBtn");

const registerForm = document.getElementById("registerForm");
const registerName = document.getElementById("registerName");
const registerEmail = document.getElementById("registerEmail");
const registerPassword = document.getElementById("registerPassword");
const registerSubmitBtn = document.getElementById("registerSubmitBtn");

// Show a success or error message inside #authMessage
function showAuthMessage(message, type) {
  authMessage.textContent = message;
  authMessage.classList.remove("hidden", "success", "error");
  authMessage.classList.add(type);
}

// Hide and clear #authMessage
function hideAuthMessage() {
  authMessage.textContent = "";
  authMessage.classList.add("hidden");
  authMessage.classList.remove("success", "error");
}

// Switch to the Login form
function switchToLogin(shouldClearMessage = true) {
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");

  showLoginBtn.classList.add("active");
  showLoginBtn.setAttribute("aria-pressed", "true");

  showRegisterBtn.classList.remove("active");
  showRegisterBtn.setAttribute("aria-pressed", "false");

  if (shouldClearMessage) {
    hideAuthMessage();
  }
}

// Switch to the Registration form
function switchToRegister(shouldClearMessage = true) {
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");

  showRegisterBtn.classList.add("active");
  showRegisterBtn.setAttribute("aria-pressed", "true");

  showLoginBtn.classList.remove("active");
  showLoginBtn.setAttribute("aria-pressed", "false");

  if (shouldClearMessage) {
    hideAuthMessage();
  }
}

// Handle tab button clicks
showLoginBtn.addEventListener("click", () => {
  switchToLogin(true);
});

showRegisterBtn.addEventListener("click", () => {
  switchToRegister(true);
});

// Handle User Registration
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAuthMessage();

  const name = registerName.value.trim();
  const email = registerEmail.value.trim();
  const password = registerPassword.value;

  if (!name || !email || !password) {
    showAuthMessage("Please fill in your name, email, and password.", "error");
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    showAuthMessage("Please enter a valid email address.", "error");
    return;
  }

  if (password.length < 8) {
    showAuthMessage("Password must be at least 8 characters long.", "error");
    return;
  }

  registerSubmitBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ name, email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      showAuthMessage(
        data.message || "Registration failed. Please try again.",
        "error"
      );
      return;
    }

    // Clear the registration form and switch to the login form
    registerForm.reset();
    loginEmail.value = email;
    loginPassword.value = "";
    switchToLogin(false);
    showAuthMessage(
      "Registration successful! Please log in with your new account.",
      "success"
    );
  } catch (error) {
    console.error("Registration network error:", error);
    showAuthMessage(
      "Unable to connect to the server. Make sure the backend is running.",
      "error"
    );
  } finally {
    registerSubmitBtn.disabled = false;
  }
});

// Handle User Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAuthMessage();

  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  if (!email || !password) {
    showAuthMessage("Please enter both your email and password.", "error");
    return;
  }

  loginSubmitBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE_URL}/api/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      showAuthMessage(
        data.message || "Invalid email or password.",
        "error"
      );
      return;
    }

    // Redirect to the dashboard after successful login
    window.location.href = "dashboard.html";
  } catch (error) {
    console.error("Login network error:", error);
    showAuthMessage(
      "Unable to connect to the server. Make sure the backend is running.",
      "error"
    );
  } finally {
    loginSubmitBtn.disabled = false;
  }
});
