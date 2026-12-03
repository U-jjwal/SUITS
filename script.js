const menuButton = document.querySelector(".menu");
const nav = document.querySelector(".nav");
const authModal = document.querySelector("#auth-modal");
const problemModal = document.querySelector("#problem-modal");
const requestModal = document.querySelector("#request-modal");
const authActions = document.querySelector("#auth-actions");
const accountActions = document.querySelector("#account-actions");
const accountName = document.querySelector("#account-name");
const dashboard = document.querySelector("#dashboard");
const lawyerList = document.querySelector("#lawyer-list");
const requestList = document.querySelector("#request-list");
let currentUser = null;
let pendingLawyerId = null;
let requestLawyerId = null;
let suggestedArea = "";
let suggestedIssue = "";

menuButton.addEventListener("click", () => nav.classList.toggle("open"));
nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => nav.classList.remove("open")));

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The server returned an unexpected response. Please try again.");
  }
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

function openModal(modal) {
  document.querySelectorAll(".modal").forEach((item) => { item.hidden = true; });
  modal.hidden = false;
  const firstInput = modal.querySelector("input, textarea, select");
  if (firstInput) firstInput.focus();
}

function closeModal(modal) {
  modal.hidden = true;
}

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.closest(".modal")));
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") document.querySelectorAll(".modal:not([hidden])").forEach(closeModal);
});

function showAuthTab(tab) {
  const isLogin = tab === "login";
  document.querySelector("#login-form").hidden = !isLogin;
  document.querySelector("#register-form").hidden = isLogin;
  document.querySelector("#login-tab").classList.toggle("active", isLogin);
  document.querySelector("#register-tab").classList.toggle("active", !isLogin);
  document.querySelector("#login-tab").setAttribute("aria-selected", String(isLogin));
  document.querySelector("#register-tab").setAttribute("aria-selected", String(!isLogin));
  document.querySelector("#auth-title").textContent = isLogin ? "Welcome back." : "Create your Suits account.";
}

document.querySelectorAll("[data-auth]").forEach((button) => {
  button.addEventListener("click", () => {
    const tab = button.dataset.auth;
    showAuthTab(tab);
    openModal(authModal);
  });
});
document.querySelectorAll(".tab").forEach((button) => button.addEventListener("click", () => showAuthTab(button.dataset.tab)));

const roleSelect = document.querySelector("#register-role");
const lawyerFields = document.querySelector("#lawyer-fields");
function resetRegistrationForm(form) {
  form.reset();
  lawyerFields.hidden = true;
  lawyerFields.querySelectorAll("input").forEach((input) => { input.required = false; });
}
roleSelect.addEventListener("change", () => {
  const isLawyer = roleSelect.value === "lawyer";
  lawyerFields.hidden = !isLawyer;
  lawyerFields.querySelectorAll("input").forEach((input) => { input.required = isLawyer; });
});

function clearErrors() {
  document.querySelectorAll(".form-error").forEach((element) => { element.textContent = ""; });
}

function updateAccount() {
  authActions.hidden = Boolean(currentUser);
  accountActions.hidden = !currentUser;
  dashboard.hidden = !currentUser;
  if (!currentUser) return;
  accountName.textContent = currentUser.name;
  const detail = currentUser.role === "lawyer" && currentUser.status === "Verification pending"
    ? "Lawyer account · Verification pending. Your profile will appear in the verified directory after admin approval."
    : currentUser.role === "lawyer" ? "Lawyer account · Verified." : "Client account · Track your lawyer requests here.";
  document.querySelector("#dashboard-intro").textContent = detail;
  loadRequests();
}

document.querySelector("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector("#login-error");
  error.textContent = "";
  const values = Object.fromEntries(new FormData(form));
  try {
    const result = await api("/api/login", { method: "POST", body: JSON.stringify(values) });
    currentUser = result.user;
    form.reset();
    closeModal(authModal);
    updateAccount();
    continuePendingRequest();
  } catch (reason) {
    error.textContent = reason.message;
  }
});

document.querySelector("#register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector("#register-error");
  error.textContent = "";
  const values = Object.fromEntries(new FormData(form));
  if (values.password.length < 8) {
    error.textContent = "Password must be at least 8 characters.";
    return;
  }
  if (values.password !== values.confirmPassword) {
    error.textContent = "Passwords do not match.";
    return;
  }
  try {
    const result = await api("/api/register", { method: "POST", body: JSON.stringify(values) });
    currentUser = result.user;
    resetRegistrationForm(form);
    closeModal(authModal);
    updateAccount();
    continuePendingRequest();
  } catch (reason) {
    error.textContent = reason.message;
  }
});

document.querySelector("#logout-button").addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST", body: "{}" });
    currentUser = null;
    pendingLawyerId = null;
    updateAccount();
    requestList.replaceChildren();
  } catch (reason) {
    window.alert(reason.message);
  }
});

const searchInput = document.querySelector("#lawyer-search");
const practiceFilter = document.querySelector("#practice-filter");
const cityFilter = document.querySelector("#city-filter");
let filterTimer;
function fillFilter(select, values, placeholder) {
  const previous = select.value;
  select.replaceChildren(new Option(placeholder, ""));
  values.forEach((value) => select.add(new Option(value, value)));
  if (values.includes(previous)) select.value = previous;
}

async function loadLawyers() {
  const params = new URLSearchParams({
    name: searchInput.value,
    practiceArea: practiceFilter.value,
    city: cityFilter.value,
  });
  try {
    const data = await api(`/api/lawyers?${params}`);
    fillFilter(practiceFilter, data.filters.practiceAreas, "All practice areas");
    fillFilter(cityFilter, data.filters.cities, "All cities");
    lawyerList.replaceChildren();
    if (!data.lawyers.length) {
      const empty = document.createElement("p");
      empty.className = "no-results";
      empty.textContent = "No verified lawyers match your filters yet.";
      lawyerList.append(empty);
      return;
    }
    data.lawyers.forEach((lawyer) => {
      const card = document.createElement("article");
      card.className = "lawyer-result";
      const title = document.createElement("h3");
      title.textContent = lawyer.name;
      const area = document.createElement("p");
      area.textContent = lawyer.practiceArea;
      const location = document.createElement("p");
      location.textContent = lawyer.city;
      const verified = document.createElement("p");
      verified.className = "verified-label";
      verified.textContent = "✓ Verified lawyer";
      const button = document.createElement("button");
      button.className = "request-button";
      button.textContent = "Send request";
      button.addEventListener("click", () => startRequest(lawyer.id));
      card.append(title, area, location, verified, button);
      lawyerList.append(card);
    });
  } catch (error) {
    lawyerList.replaceChildren();
    const message = document.createElement("p");
    message.className = "no-results";
    message.textContent = error.message;
    lawyerList.append(message);
  }
}

[searchInput, practiceFilter, cityFilter].forEach((element) => {
  element.addEventListener(element === searchInput ? "input" : "change", () => {
    window.clearTimeout(filterTimer);
    filterTimer = window.setTimeout(loadLawyers, 180);
  });
});

function startRequest(lawyerId) {
  requestLawyerId = lawyerId;
  if (!currentUser) {
    pendingLawyerId = lawyerId;
    showAuthTab("login");
    openModal(authModal);
    return;
  }
  if (currentUser.role !== "client") {
    window.alert("Only client accounts can send lawyer requests.");
    return;
  }
  document.querySelector('#request-form [name="issue"]').value = suggestedIssue;
  openModal(requestModal);
}

function continuePendingRequest() {
  if (!pendingLawyerId) return;
  if (currentUser.role !== "client") {
    pendingLawyerId = null;
    window.alert("Only client accounts can send lawyer requests.");
    return;
  }
  requestLawyerId = pendingLawyerId;
  pendingLawyerId = null;
  document.querySelector('#request-form [name="issue"]').value = suggestedIssue;
  openModal(requestModal);
}

document.querySelector("#request-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.querySelector("#request-error");
  error.textContent = "";
  try {
    await api("/api/requests", {
      method: "POST",
      body: JSON.stringify({ lawyerId: requestLawyerId, issue: new FormData(form).get("issue") }),
    });
    form.reset();
    closeModal(requestModal);
    requestLawyerId = null;
    suggestedIssue = "";
    updateAccount();
    document.querySelector("#dashboard").scrollIntoView({ behavior: "smooth" });
  } catch (reason) {
    error.textContent = reason.message;
  }
});

async function loadRequests() {
  try {
    const data = await api("/api/requests");
    requestList.replaceChildren();
    if (!data.requests.length) {
      const empty = document.createElement("p");
      empty.className = "no-results";
      empty.textContent = currentUser.role === "client" ? "You have not sent any requests yet." : "You have no incoming requests.";
      requestList.append(empty);
      return;
    }
    data.requests.forEach((request) => {
      const card = document.createElement("article");
      card.className = "request-card";
      const title = document.createElement("h3");
      title.textContent = currentUser.role === "client" ? request.lawyerName : request.clientName;
      const issue = document.createElement("p");
      issue.textContent = request.issue;
      const status = document.createElement("span");
      status.className = "request-status";
      status.textContent = request.status;
      card.append(title, issue, status);
      if (currentUser.role === "client" && request.practiceArea) {
        const detail = document.createElement("p");
        detail.textContent = `${request.practiceArea} · ${request.city}`;
        card.append(detail);
      }
      if (currentUser.role === "lawyer" && request.status === "Pending") {
        ["Accepted", "Declined"].forEach((nextStatus) => {
          const button = document.createElement("button");
          button.className = `request-action${nextStatus === "Declined" ? " secondary-action" : ""}`;
          button.textContent = nextStatus;
          button.addEventListener("click", () => updateRequest(request.id, nextStatus));
          card.append(button);
        });
      }
      requestList.append(card);
    });
  } catch (error) {
    requestList.replaceChildren();
    const message = document.createElement("p");
    message.className = "no-results";
    message.textContent = error.message;
    requestList.append(message);
  }
}

async function updateRequest(id, status) {
  try {
    await api(`/api/requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    loadRequests();
  } catch (error) {
    window.alert(error.message);
  }
}

document.querySelector("#describe-button").addEventListener("click", () => {
  document.querySelector("#problem-suggestions").hidden = true;
  document.querySelector("#show-matching-lawyers").hidden = true;
  document.querySelector("#problem-form").reset();
  openModal(problemModal);
});

const categories = [
  { area: "Family Law", terms: /divorce|custody|marriage|maintenance|domestic|family/ },
  { area: "Property Law", terms: /property|tenant|rent|landlord|lease|real estate/ },
  { area: "Criminal Law", terms: /police|criminal|arrest|bail|fir|theft|assault/ },
  { area: "Employment Law", terms: /work|job|salary|employer|employment|termination|workplace/ },
  { area: "Business Law", terms: /business|company|contract|startup|partnership/ },
  { area: "Consumer Law", terms: /refund|consumer|product|service|purchase/ },
];
const checklists = {
  "Family Law": ["Relevant marriage or family documents", "Any court notices or prior orders", "A brief timeline of important events"],
  "Property Law": ["Ownership, lease, or rental documents", "Payment receipts and written communications", "Any notices or agreements"],
  "Criminal Law": ["Any police or court paperwork", "A dated summary of events", "Relevant messages or witness details"],
  "Employment Law": ["Employment contract or offer letter", "Payslips and relevant workplace messages", "Any written notice or policy"],
  "Business Law": ["Relevant contracts or company documents", "A timeline of communications", "Invoices or payment records"],
  "Consumer Law": ["Proof of purchase or service", "Messages with the seller or provider", "Any complaint or response already received"],
  "General legal query": ["Relevant contracts, letters, or notices", "A brief timeline of events", "Any supporting records you already have"],
};

document.querySelector("#problem-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const issue = String(new FormData(form).get("issue") || "").trim();
  const city = String(new FormData(form).get("city") || "").trim();
  const match = categories.find((category) => category.terms.test(issue));
  suggestedArea = match ? match.area : "General legal query";
  const result = document.querySelector("#problem-suggestions");
  result.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = `Suggested category: ${suggestedArea}`;
  const intro = document.createElement("p");
  intro.textContent = "A useful starting checklist:";
  const list = document.createElement("ul");
  checklists[suggestedArea].forEach((item) => {
    const line = document.createElement("li");
    line.textContent = item;
    list.append(line);
  });
  result.append(heading, intro, list);
  result.hidden = false;
  document.querySelector("#problem-error").textContent = "";
  document.querySelector("#show-matching-lawyers").hidden = false;
  document.querySelector("#show-matching-lawyers").dataset.issue = issue;
  document.querySelector("#show-matching-lawyers").dataset.city = city;
});

document.querySelector("#show-matching-lawyers").addEventListener("click", () => {
  const issue = document.querySelector("#show-matching-lawyers").dataset.issue;
  const city = document.querySelector("#show-matching-lawyers").dataset.city;
  suggestedIssue = issue;
  closeModal(problemModal);
  searchInput.value = "";
  practiceFilter.value = [...practiceFilter.options].some((option) => option.value === suggestedArea) ? suggestedArea : "";
  cityFilter.value = [...cityFilter.options].find((option) => option.value.toLowerCase() === city.toLowerCase())?.value || "";
  loadLawyers();
  document.querySelector("#find-a-lawyer").scrollIntoView({ behavior: "smooth" });
});

document.querySelector(".dashboard-link").addEventListener("click", (event) => {
  event.preventDefault();
  dashboard.scrollIntoView({ behavior: "smooth" });
  nav.classList.remove("open");
});

async function initialize() {
  try {
    const result = await api("/api/me");
    currentUser = result.user;
    updateAccount();
  } catch {
    const message = document.createElement("p");
    message.className = "no-results";
    message.textContent = "Could not connect to Suits. Start the server with npm start and refresh this page.";
    lawyerList.replaceChildren(message);
  }
  loadLawyers();
}

initialize();
