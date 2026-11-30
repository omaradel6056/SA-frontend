/* Student Course Registration System - SPA Logic */
const DEFAULT = [
  { id: 1, code: "CS101", title: "Introduction to Programming", credits: 3, instructor: "Dr. Sara Hassan", cap: 40, enr: 32, pre: "None", day: "Sun", time: "09:00-10:30", room: "Hall A1", desc: "Basics of programming, control flow, functions and problem solving." },
  { id: 2, code: "CS201", title: "Data Structures", credits: 3, instructor: "Dr. Ahmed Fathy", cap: 35, enr: 35, pre: "CS101", day: "Mon", time: "11:00-12:30", room: "Lab 2", desc: "Lists, stacks, queues, trees, graphs and complexity analysis." },
  { id: 3, code: "IS210", title: "Database Systems", credits: 3, instructor: "Dr. Mona Ali", cap: 40, enr: 28, pre: "CS101", day: "Tue", time: "09:00-10:30", room: "Hall B2", desc: "Relational model, SQL, normalization and transactions." },
  { id: 4, code: "IS220", title: "Systems Analysis and Design", credits: 3, instructor: "Dr. Khaled Samir", cap: 30, enr: 22, pre: "None", day: "Wed", time: "13:00-14:30", room: "Hall C1", desc: "Requirements, UML modelling and system design." },
  { id: 5, code: "MA110", title: "Discrete Mathematics", credits: 3, instructor: "Dr. Hoda Nabil", cap: 50, enr: 41, pre: "None", day: "Sun", time: "09:00-10:30", room: "Hall A3", desc: "Logic, sets, relations, graphs and counting." },
  { id: 6, code: "CS230", title: "Computer Networks", credits: 3, instructor: "Dr. Tamer Wahba", cap: 35, enr: 20, pre: "CS101", day: "Thu", time: "10:00-11:30", room: "Lab 4", desc: "Network layers, protocols, routing and addressing." }
];

const KEY = "scrs_v1";
const PROFILE_KEY = "scrs_profile_v1";
const SESSION_KEY = "scrs_session_v1";
const MAX_CREDITS = 18;
const DEFAULT_PROFILE = { name: "Omar Adel", studentNo: "20260412", major: "Computer Science", level: "Level 2", email: "omar@student.edu" };
const TITLES = { dashboard: "Dashboard", courses: "Courses", details: "Course Details", schedule: "My Schedule", admin: "Admin Panel" };

const $ = (id) => document.getElementById(id);
const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
};

const S = load(KEY, null) || { courses: DEFAULT.map((c) => ({ ...c })), reg: [1, 3] };
let session = load(SESSION_KEY, null);
let activeView = "login";
let selectedCourseId = 2;

const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const getProfile = () => ({ ...DEFAULT_PROFILE, ...load(PROFILE_KEY, {}) });
const byId = (id) => S.courses.find((c) => c.id == id);
const done = () => S.reg.map(byId).filter(Boolean);
const totalCredits = () => done().reduce((sum, c) => sum + (Number(c.credits) || 0), 0);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

function setSession(next) {
  session = next;
  if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
  else localStorage.removeItem(SESSION_KEY);
}

function showMsg(id, text = "", type = "info") {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.className = text ? `msg show ${type}` : "msg";
}

function statusTag(c) {
  if (c.enr >= c.cap) return '<span class="tag full">Full</span>';
  return c.cap - c.enr <= 5 ? '<span class="tag warn">Few seats</span>' : '<span class="tag ok">Open</span>';
}

function parseRange(str) {
  const parts = String(str || "").split("-").map((t) => {
    const [h, m] = t.split(":").map(Number);
    return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
  });
  return parts.length === 2 && parts[0] !== null && parts[1] !== null ? parts : null;
}

function hasConflict(course) {
  const target = parseRange(course.time);
  return done().find((x) => {
    if (x.day !== course.day) return false;
    if (x.time === course.time) return true;
    const other = parseRange(x.time);
    return target && other && target[0] < other[1] && other[0] < target[1];
  });
}

const statCardsHtml = (items) =>
  items.map(([label, val, cls = ""]) => `<div class="card stat-card"><div class="stat-label">${label}</div><div class="stat-value ${cls}">${val}</div></div>`).join("");

const tableHtml = (headers, body) =>
  `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;

/* Course Actions */
function registerCourse(id) {
  const c = byId(id);
  if (!c) return showMsg("msg", "Course not found.", "error");
  if (S.reg.includes(c.id)) return showMsg("msg", `You are already registered in ${c.code}.`, "error");
  if (c.enr >= c.cap) return showMsg("msg", `Rejected: ${c.code} is full.`, "error");
  if (c.pre && c.pre !== "None" && !(S.completed || ["CS101"]).includes(c.pre)) {
    return showMsg("msg", `Rejected: prerequisite ${c.pre} not completed.`, "error");
  }
  if (totalCredits() + (Number(c.credits) || 0) > MAX_CREDITS) {
    return showMsg("msg", `Rejected: adding ${c.code} exceeds the ${MAX_CREDITS}-credit maximum load.`, "error");
  }
  const conflict = hasConflict(c);
  if (conflict) return showMsg("msg", `Rejected: time conflict with ${conflict.code}.`, "error");

  S.reg.push(c.id);
  c.enr += 1;
  save();
  showMsg("msg", `Registered successfully in ${c.code} - ${c.title}.`, "ok");
  renderActiveView();
}

function dropCourse(id) {
  const c = byId(id);
  if (!c || !S.reg.includes(c.id)) return showMsg("msg", "Course is not in your registration list.", "error");
  S.reg = S.reg.filter((x) => x != c.id);
  c.enr = Math.max(0, c.enr - 1);
  save();
  showMsg("msg", `Dropped ${c.code}.`, "info");
  renderActiveView();
}

/* SPA Navigation & Sidebar */
function setSidebar(open) {
  $("sidebar").classList.toggle("open", open);
  $("sidebarBackdrop").classList.toggle("open", open);
  $("menuToggle").setAttribute("aria-expanded", String(open));
}

function navigate(view, { courseId = null, updateHash = true } = {}) {
  if (!session || view === "login") {
    activeView = "login";
    $("authView").classList.remove("hidden");
    $("appShell").classList.add("hidden");
    setSidebar(false);
    showMsg("authMsg");
    if (updateHash && location.hash !== "#login") location.hash = "login";
    return;
  }

  const isAdmin = session.role === "a";
  const allowed = isAdmin ? ["admin"] : ["dashboard", "courses", "details", "schedule"];
  activeView = allowed.includes(view) ? view : isAdmin ? "admin" : "dashboard";
  if (activeView === "details" && courseId !== null) selectedCourseId = courseId;

  $("authView").classList.add("hidden");
  $("appShell").classList.remove("hidden");
  document.querySelectorAll(".view").forEach((el) => el.classList.toggle("hidden", el.id !== `view-${activeView}`));

  const navActive = activeView === "details" ? "courses" : activeView;
  document.querySelectorAll("#sidebarNav .nav-item").forEach((btn) => {
    btn.classList.toggle("hidden", isAdmin ? btn.dataset.role !== "admin" : btn.dataset.role !== "student");
    btn.classList.toggle("active", btn.dataset.view === navActive);
  });

  const profile = getProfile();
  $("sidebarUserName").textContent = isAdmin ? "System Administrator" : profile.name;
  $("sidebarUserRole").textContent = isAdmin ? "Administrator" : `Student · ${profile.studentNo}`;
  $("topbarTitle").textContent = TITLES[activeView] || "Portal";
  $("topbarCreditBadge").classList.toggle("hidden", isAdmin);

  const links = isAdmin ? [["admin", "Admin Panel"]] : [["dashboard", "Dashboard"], ["courses", "Courses"], ["schedule", "My Schedule"]];
  $("footerViewLinks").innerHTML =
    links.map(([v, label]) => `<button type="button" class="link-btn" data-nav="${v}">${label}</button>`).join("") +
    `<button type="button" class="link-btn" data-logout="1">Logout</button>`;

  showMsg("msg");
  setSidebar(false);
  if (updateHash) {
    const hash = activeView === "details" ? `details?id=${encodeURIComponent(selectedCourseId)}` : activeView;
    if (location.hash.slice(1) !== hash) location.hash = hash;
  }
  renderActiveView();
}

function syncFromHash() {
  if (!session) return navigate("login", { updateHash: false });
  const [view, query = ""] = location.hash.replace(/^#/, "").split("?");
  const id = new URLSearchParams(query).get("id");
  navigate(view || (session.role === "a" ? "admin" : "dashboard"), {
    courseId: view === "details" && id !== null ? id : selectedCourseId,
    updateHash: false
  });
}

/* View Renderers */
function renderActiveView() {
  if (session?.role === "s") $("topbarCreditBadge").textContent = `${totalCredits()} / ${MAX_CREDITS} Credits`;
  ({ dashboard: renderDashboard, courses: renderCourses, details: renderDetails, schedule: renderSchedule, admin: renderAdmin })[activeView]?.();
}

function renderDashboard() {
  const p = getProfile();
  const reg = done();
  $("welcomeHeading").textContent = `Welcome, ${p.name}`;
  $("studentMeta").textContent = `Student No. ${p.studentNo} · ${p.major} · ${p.level} · Fall 2026`;
  $("dashStats").innerHTML = statCardsHtml([
    ["Registered courses", reg.length],
    ["Credit hours", `${totalCredits()} / ${MAX_CREDITS}`],
    ["Registration status", "Open", "stat-value-sm"]
  ]);
  const rows = reg.length
    ? reg.map((c) => `<tr><td><strong>${esc(c.code)}</strong></td><td><button type="button" class="table-link" data-details="${esc(c.id)}">${esc(c.title)}</button></td><td>${esc(c.day)} ${esc(c.time)}</td><td>${esc(c.credits)}</td><td><button type="button" class="btn btn-danger btn-sm" data-drop="${esc(c.id)}">Drop</button></td></tr>`).join("")
    : `<tr><td colspan="5" class="empty-cell">No courses registered yet. Browse Courses to register.</td></tr>`;
  $("dashTable").innerHTML = tableHtml(["Code", "Course", "Day / Time", "Credits", "Action"], rows);
}

function renderCourses() {
  const q = $("courseSearch").value.trim().toLowerCase();
  const openOnly = $("courseFilter").value === "o";
  const list = S.courses.filter((c) => `${c.code} ${c.title} ${c.instructor}`.toLowerCase().includes(q) && (!openOnly || c.enr < c.cap));
  const rows = list.length
    ? list.map((c) => `<tr><td><strong>${esc(c.code)}</strong></td><td><button type="button" class="table-link" data-details="${esc(c.id)}">${esc(c.title)}</button></td><td>${esc(c.instructor)}</td><td>${esc(c.credits)}</td><td><span class="seat-meta">${esc(c.enr)} / ${esc(c.cap)}</span><progress class="seat-bar" value="${esc(Math.min(c.enr, c.cap))}" max="${esc(Math.max(1, c.cap))}"></progress></td><td>${statusTag(c)}</td><td>${S.reg.includes(c.id) ? '<span class="tag ok">Registered</span>' : `<button type="button" class="btn btn-primary btn-sm" ${c.enr >= c.cap ? "disabled" : ""} data-register="${esc(c.id)}">Register</button>`}</td></tr>`).join("")
    : `<tr><td colspan="7" class="empty-cell">No matching courses found.</td></tr>`;
  $("coursesTable").innerHTML = tableHtml(["Code", "Title", "Instructor", "Credits", "Seats", "Status", "Action"], rows);
}

function renderDetails() {
  const c = selectedCourseId ? byId(selectedCourseId) : byId(2) || S.courses[0];
  if (!c) {
    $("detailsCard").innerHTML = `<h1>Course Not Found</h1><p class="sub">The requested course could not be found or may have been removed.</p>`;
    return;
  }
  const fields = [
    ["Instructor", c.instructor],
    ["Credit hours", `${c.credits} Credits`],
    ["Schedule", `${c.day} · ${c.time}`],
    ["Room", c.room],
    ["Prerequisite", c.pre],
    ["Seats available", `${Math.max(0, c.cap - c.enr)} left of ${c.cap}`]
  ];
  const btn = S.reg.includes(c.id)
    ? `<button type="button" class="btn btn-danger" data-drop="${esc(c.id)}">Drop course</button>`
    : `<button type="button" class="btn btn-primary" ${c.enr >= c.cap ? "disabled" : ""} data-register="${esc(c.id)}">Register for this course</button>`;

  $("detailsCard").innerHTML = `
    <div class="details-header"><div><h1>${esc(c.code)} — ${esc(c.title)}</h1><p class="sub">${esc(c.desc || "No course description available.")}</p></div>${statusTag(c)}</div>
    <div class="details-grid">${fields.map(([k, v]) => `<div class="detail-item"><div class="detail-label">${k}</div><div class="detail-value">${esc(v)}</div></div>`).join("")}</div>
    <div class="btn-group">${btn}</div>`;
}

function renderSchedule() {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu"];
  const reg = done();
  const slots = Array.from(new Set(["09:00-10:30", "10:00-11:30", "11:00-12:30", "13:00-14:30", ...reg.map((c) => c.time).filter(Boolean)])).sort();
  const rows = slots.map((slot) => `<tr><th>${esc(slot)}</th>${days.map((day) => {
    const m = reg.find((c) => c.day === day && c.time === slot);
    return `<td>${m ? `<button type="button" class="schedule-cell" data-details="${esc(m.id)}">${esc(m.code)}<br>${esc(m.room)}</button>` : ""}</td>`;
  }).join("")}</tr>`).join("");
  $("scheduleTable").innerHTML = tableHtml(["Time", ...days], rows);
  $("scheduleCredits").textContent = `${totalCredits()} / ${MAX_CREDITS}`;
}

function renderAdmin() {
  $("adminStats").innerHTML = statCardsHtml([
    ["Courses", S.courses.length],
    ["Total enrollments", S.courses.reduce((sum, c) => sum + c.enr, 0)],
    ["Full courses", S.courses.filter((c) => c.enr >= c.cap).length]
  ]);
  const rows = S.courses.length
    ? S.courses.map((c) => `<tr><td><strong>${esc(c.code)}</strong></td><td>${esc(c.title)}</td><td>${esc(c.enr)} / ${esc(c.cap)}</td><td>${statusTag(c)}</td><td><div class="table-actions"><button type="button" class="btn btn-secondary btn-sm" data-cap="${esc(c.id)}">Edit capacity</button><button type="button" class="btn btn-danger btn-sm" data-del="${esc(c.id)}">Delete</button></div></td></tr>`).join("")
    : `<tr><td colspan="5" class="empty-cell">No courses available.</td></tr>`;
  $("adminTable").innerHTML = tableHtml(["Code", "Title", "Enrolled / Capacity", "Status", "Actions"], rows);
}

/* Auth & Admin Actions */
function setupAuth() {
  const showPanel = (targetId) => {
    ["loginPanel", "registerPanel", "forgotPanel"].forEach((id) => $(id).classList.toggle("hidden", id !== targetId));
    showMsg("authMsg");
  };

  $("role").addEventListener("change", () => {
    if ($("role").value === "a" && $("em").value === DEFAULT_PROFILE.email) $("em").value = "admin@university.edu";
    else if ($("role").value === "s" && $("em").value === "admin@university.edu") $("em").value = getProfile().email;
  });

  $("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("em").value.trim();
    if (!email.includes("@")) return showMsg("authMsg", "Please enter a valid university email.", "error");
    if ($("pw").value.length < 4) return showMsg("authMsg", "Please enter your password (at least 4 characters).", "error");
    const role = $("role").value === "a" ? "a" : "s";
    setSession({ role, email });
    navigate(role === "a" ? "admin" : "dashboard");
  });

  $("openRegister").addEventListener("click", () => showPanel("registerPanel"));
  $("openForgot").addEventListener("click", () => showPanel("forgotPanel"));
  document.querySelectorAll(".back-to-login").forEach((b) => b.addEventListener("click", () => showPanel("loginPanel")));

  $("registerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("regName").value.trim();
    const email = $("regEmail").value.trim();
    if (!name || !email.includes("@") || $("regPw").value.length < 6) {
      return showMsg("authMsg", "Enter your full name, valid email, and a 6+ character password.", "error");
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...DEFAULT_PROFILE, name, email, studentNo: String(Math.floor(20260000 + Math.random() * 9000)) }));
    e.target.reset();
    $("em").value = email;
    $("role").value = "s";
    showPanel("loginPanel");
    showMsg("authMsg", "Student account created. You can now sign in.", "ok");
  });

  $("forgotForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("forgotEmail").value.trim();
    if (!email.includes("@")) return showMsg("authMsg", "Please enter a valid university email.", "error");
    e.target.reset();
    showPanel("loginPanel");
    showMsg("authMsg", `Password reset instructions sent to ${email}.`, "ok");
  });
}

function addCourse() {
  const code = $("nc").value.trim().toUpperCase();
  const title = $("nt").value.trim();
  const cap = Number($("ncap").value);
  if (!code || !title || !$("ncap").value) return showMsg("msg", "Fill in all fields.", "error");
  if (!Number.isInteger(cap) || cap <= 0) return showMsg("msg", "Capacity must be a positive whole number.", "error");
  if (S.courses.some((c) => c.code.toUpperCase() === code)) return showMsg("msg", `Course code ${code} already exists.`, "error");

  S.courses.push({ id: Date.now(), code, title, credits: 3, instructor: "TBA", cap, enr: 0, pre: "None", day: "Sun", time: "09:00-10:30", room: "TBA", desc: "Course added by administrator." });
  save();
  $("addCourseForm").reset();
  showMsg("msg", `Course ${code} added.`, "ok");
  renderAdmin();
}

function editCapacity(id) {
  const c = byId(id);
  const raw = c && prompt(`New capacity for ${c.code} (min ${c.enr})`, String(c.cap));
  if (raw == null) return;
  const cap = Number(raw.trim());
  if (!Number.isInteger(cap) || cap <= 0) return showMsg("msg", "Capacity must be a positive whole number.", "error");
  if (cap < c.enr) return showMsg("msg", `Capacity cannot be less than enrolled students (${c.enr}).`, "error");
  c.cap = cap;
  save();
  showMsg("msg", `Capacity for ${c.code} updated to ${cap}.`, "ok");
  renderAdmin();
}

function deleteCourse(id) {
  const c = byId(id);
  if (!c) return;
  S.courses = S.courses.filter((x) => x.id != id);
  S.reg = S.reg.filter((x) => x != id);
  save();
  showMsg("msg", `Course ${c.code} deleted.`, "info");
  renderAdmin();
}

/* Initialization */
document.addEventListener("DOMContentLoaded", () => {
  setupAuth();
  $("menuToggle").addEventListener("click", () => setSidebar(!$("sidebar").classList.contains("open")));
  $("sidebarBackdrop").addEventListener("click", () => setSidebar(false));
  $("logoutBtn").addEventListener("click", () => { setSession(null); navigate("login"); });
  $("courseSearch").addEventListener("input", renderCourses);
  $("courseFilter").addEventListener("change", renderCourses);
  $("addCourseForm").addEventListener("submit", (e) => { e.preventDefault(); addCourse(); });

  $("appShell").addEventListener("click", (e) => {
    const t = e.target.closest("[data-view],[data-nav],[data-logout],[data-details],[data-register],[data-drop],[data-cap],[data-del]");
    if (!t) return;
    if (t.dataset.view) return navigate(t.dataset.view);
    if (t.dataset.nav) return navigate(t.dataset.nav);
    if (t.dataset.logout) { setSession(null); return navigate("login"); }
    if (t.dataset.details) return navigate("details", { courseId: Number(t.dataset.details) });
    if (t.dataset.register) return registerCourse(Number(t.dataset.register));
    if (t.dataset.drop) return dropCourse(Number(t.dataset.drop));
    if (t.dataset.cap) return editCapacity(Number(t.dataset.cap));
    if (t.dataset.del) return deleteCourse(Number(t.dataset.del));
  });

  window.addEventListener("hashchange", syncFromHash);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setSidebar(false); });
  session ? syncFromHash() : navigate("login", { updateHash: false });
});
