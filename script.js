const BASE_URL = "http://localhost:5000";

// --- DOM Element References ---
const authSection = document.getElementById("auth-section");
const farmerRegisterSection = document.getElementById(
  "farmer-register-section"
);
const farmerLoginSection = document.getElementById("farmer-login-section");
const adminLoginSection = document.getElementById("admin-login-section");
const farmerDashboard = document.getElementById("farmer-dashboard");
const adminDashboard = document.getElementById("admin-dashboard");

const logoutBtn = document.getElementById("logoutBtn");

const farmerRegisterForm = document.getElementById("farmer-register-form");
const farmerLoginForm = document.getElementById("farmer-login-form");
const adminLoginForm = document.getElementById("admin-login-form");
const bookProduceForm = document.getElementById("book-produce-form");

const myBookingsList = document.getElementById("my-bookings-list");
const allBookingsList = document.getElementById("all-bookings-list");

// --- State Variables ---
let currentToken = null;
let userRole = null; // 'farmer' or 'admin'

// --- Utility Functions ---
function showSection(section) {
  // Hide all sections first
  const sections = [
    authSection,
    farmerRegisterSection,
    farmerLoginSection,
    adminLoginSection,
    farmerDashboard,
    adminDashboard,
  ];
  sections.forEach((s) => s.classList.add("hidden"));

  // Then show the requested one
  section.classList.remove("hidden");
}

function updateUI() {
  if (currentToken && userRole) {
    logoutBtn.style.display = "block";
    authSection.classList.add("hidden");
    if (userRole === "farmer") {
      showSection(farmerDashboard);
      fetchFarmerBookings();
    } else if (userRole === "admin") {
      showSection(adminDashboard);
      fetchAllBookings();
    }
  } else {
    logoutBtn.style.display = "none";
    showSection(authSection);
  }
}

function handleLogout() {
  currentToken = null;
  userRole = null;
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  updateUI();
}

// --- API Calls ---

async function postData(url, data, token = null) {
  const headers = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = token;
  }

  try {
    const response = await fetch(`${BASE_URL}${url}`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
    return await response.json();
  } catch (error) {
    console.error("API Error:", error);
    return { error: "Failed to connect to the server." };
  }
}

async function getData(url, token = null) {
  const headers = {};
  if (token) {
    headers["Authorization"] = token;
  }

  try {
    const response = await fetch(`${BASE_URL}${url}`, { headers });
    return await response.json();
  } catch (error) {
    console.error("API Error:", error);
    return [];
  }
}

async function putData(url, data, token) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: token,
  };

  try {
    const response = await fetch(`${BASE_URL}${url}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(data),
    });
    return await response.json();
  } catch (error) {
    console.error("API Error:", error);
    return { error: "Failed to connect to the server." };
  }
}

// --- Event Handlers ---

// Navigation Buttons
document
  .getElementById("show-farmer-register")
  .addEventListener("click", () => showSection(farmerRegisterSection));
document
  .getElementById("show-farmer-login")
  .addEventListener("click", () => showSection(farmerLoginSection));
document
  .getElementById("show-admin-login")
  .addEventListener("click", () => showSection(adminLoginSection));
document.querySelectorAll(".back-btn").forEach((btn) => {
  btn.addEventListener("click", () => showSection(authSection));
});
logoutBtn.addEventListener("click", handleLogout);

// Farmer Registration
farmerRegisterForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    name: document.getElementById("reg-name").value,
    mobileNumber: document.getElementById("reg-mobile").value,
    address: document.getElementById("reg-address").value,
    password: document.getElementById("reg-password").value,
  };
  const result = await postData("/farmers/register", data);
  alert(result.message || result.error);
  if (result.message) {
    showSection(farmerLoginSection);
  }
});

// Farmer Login
farmerLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    mobileNumber: document.getElementById("login-mobile").value,
    password: document.getElementById("login-password").value,
  };
  const result = await postData("/farmers/login", data);
  if (result.token) {
    currentToken = result.token;
    userRole = "farmer";
    localStorage.setItem("token", currentToken);
    localStorage.setItem("role", userRole);
    updateUI();
  } else {
    alert(result.error);
  }
});

// Admin Login
adminLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    password: document.getElementById("admin-password").value,
  };
  const result = await postData("/admin/login", data);
  if (result.token) {
    currentToken = result.token;
    userRole = "admin";
    localStorage.setItem("token", currentToken);
    localStorage.setItem("role", userRole);
    updateUI();
  } else {
    alert(result.error);
  }
});

// Book Produce
bookProduceForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    produceType: document.getElementById("produce-type").value,
    quantity: document.getElementById("quantity").value,
    preferredDate: document.getElementById("preferred-date").value,
  };
  const result = await postData("/produce/book", data, currentToken);
  alert(result.message || result.error);
  if (result.message) {
    bookProduceForm.reset();
    fetchFarmerBookings();
  }
});

// Fetch Farmer's Bookings
async function fetchFarmerBookings() {
  const bookings = await getData("/produce/mybookings", currentToken);
  myBookingsList.innerHTML = "";
  if (bookings.length === 0) {
    myBookingsList.innerHTML = "<li>You have no bookings yet.</li>";
  } else {
    bookings.forEach((booking) => {
      const li = document.createElement("li");
      li.className = `status-${booking.status}`;
      li.innerHTML = `
                <div class="booking-info">
                    <strong>${booking.produceType}</strong> - ${
        booking.quantity
      } kg<br>
                    <span>Status: ${booking.status.toUpperCase()}</span>
                    ${
                      booking.assignedDate
                        ? `<br>Assigned Date: ${new Date(
                            booking.assignedDate
                          ).toLocaleDateString()}`
                        : ""
                    }
                </div>
            `;
      myBookingsList.appendChild(li);
    });
  }
}

// Fetch All Bookings for Admin
async function fetchAllBookings() {
  const bookings = await getData("/produce/all", currentToken);
  allBookingsList.innerHTML = "";
  if (bookings.length === 0) {
    allBookingsList.innerHTML = "<li>No bookings available.</li>";
  } else {
    bookings.forEach((booking) => {
      const li = document.createElement("li");
      li.className = `status-${booking.status}`;

      let actionsHtml = "";
      if (booking.status === "pending") {
        actionsHtml = `
                    <div class="booking-actions">
                        <button onclick="approveBooking('${booking._id}')">Approve</button>
                        <button onclick="rejectBooking('${booking._id}')">Reject</button>
                    </div>
                `;
      }

      li.innerHTML = `
                <div class="booking-info">
                    <strong>${booking.farmerId.name}</strong> (${
        booking.farmerId.mobileNumber
      })<br>
                    ${booking.produceType} - ${booking.quantity} kg<br>
                    Preferred Date: ${new Date(
                      booking.preferredDate
                    ).toLocaleDateString()}<br>
                    <span>Status: ${booking.status.toUpperCase()}</span>
                    ${
                      booking.assignedDate
                        ? `<br>Assigned Date: ${new Date(
                            booking.assignedDate
                          ).toLocaleDateString()}`
                        : ""
                    }
                </div>
                ${actionsHtml}
            `;
      allBookingsList.appendChild(li);
    });
  }
}

// Admin Actions
async function approveBooking(bookingId) {
  const assignedDate = prompt("Enter the assigned date (YYYY-MM-DD):");
  if (!assignedDate) return;
  const result = await putData(
    `/produce/${bookingId}/approve`,
    { assignedDate },
    currentToken
  );
  alert(result.message || result.error);
  if (result.message) {
    fetchAllBookings();
  }
}

async function rejectBooking(bookingId) {
  const result = await putData(
    `/produce/${bookingId}/reject`,
    {},
    currentToken
  );
  alert(result.message || result.error);
  if (result.message) {
    fetchAllBookings();
  }
}

// --- Initial Check on page load ---
document.addEventListener("DOMContentLoaded", () => {
  // Check for existing token in localStorage
  currentToken = localStorage.getItem("token");
  userRole = localStorage.getItem("role");
  updateUI();
});
