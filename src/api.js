const API = "http://localhost:8000";

// --- Token storage -----------------------------------------------------------

export function saveToken(token) {
  localStorage.setItem("scheduleai_token", token);
}

export function getToken() {
  return localStorage.getItem("scheduleai_token");
}

export function clearToken() {
  localStorage.removeItem("scheduleai_token");
}

// --- Base fetch with auth header ---------------------------------------------

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API}${path}`, { ...options, headers });

  // Token expired or invalid — force logout
  if (response.status === 401) {
    clearToken();
    window.location.reload();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail || detail;
    } catch {}
    throw new Error(detail);
  }

  return response.json();
}

// --- Field normalisation (snake_case → camelCase) ----------------------------

function toCamelTask(t) {
  return {
    id: t.id,
    title: t.title,
    category: t.category,
    priority: t.priority,
    startHour: t.start_hour,
    startMin: t.start_min,
    endHour: t.end_hour,
    endMin: t.end_min,
    color: t.color,
    estimatedMins: t.estimated_mins,
    aiNote: t.ai_note,
    icon: t.icon,
    tags: t.tags || [],
  };
}

function toCamelStats(stats) {
  return (stats || []).map(s => ({
    label: s.label,
    value: s.value,
    delta: s.delta,
    positive: s.positive,
  }));
}

function toCamelProfile(p, focusScore = 0) {
  const fmt = h => {
    const period = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12} ${period}`;
  };
  return {
    name: p.name,
    focusPeak: `${fmt(p.focus_peak_start)} – ${fmt(p.focus_peak_end)}`,
    focusPeakStart: p.focus_peak_start,
    focusPeakEnd: p.focus_peak_end,
    avgFocusMins: p.avg_focus_mins,
    durationMultiplier: p.duration_multiplier,
    workStartHour: p.work_start_hour,
    workEndHour: p.work_end_hour,
    burnoutRisk: "Low",
    focusScore,
  };
}

function toCamelRawTask(t) {
  return {
    title: t.title,
    category: t.category,
    priority: t.priority,
    estimatedMins: t.estimated_mins,
    fixedStartHour: t.fixed_start_hour,
    fixedStartMin: t.fixed_start_min,
    tags: t.tags || [],
    icon: t.icon,
    deadlineToday: t.deadline_today,
    _raw: t,
  };
}

// --- Auth API ----------------------------------------------------------------

export async function register(username, email, password) {
  const data = await apiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, email, password }),
  });
  saveToken(data.access_token);
  return data; // { user_id, username, is_onboarded }
}

export async function login(username, password) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  saveToken(data.access_token);
  return data; // { user_id, username, is_onboarded }
}

export function logout() {
  clearToken();
}

// --- Onboarding API ----------------------------------------------------------

export async function saveOnboarding(answers) {
  // answers shape matches OnboardingRequest on the backend
  return apiFetch("/profile/onboarding", {
    method: "POST",
    body: JSON.stringify(answers),
  });
}

export async function getOnboardingData() {
  return apiFetch("/profile/onboarding-data");
}

// --- Schedule API ------------------------------------------------------------

export async function extractTasks(transcript) {
  const data = await apiFetch("/tasks/extract", {
    method: "POST",
    body: JSON.stringify({
      transcript,
      current_time: new Date().toISOString(),
    }),
  });
  return {
    tasks: data.tasks.map(toCamelRawTask),
    taskCount: data.task_count,
    transcript: data.transcript,
  };
}

export async function generateSchedule(tasks, profile, dayLabel) {
  const data = await apiFetch("/schedule/generate", {
    method: "POST",
    body: JSON.stringify({ tasks, profile, day_label: dayLabel }),
  });
  return {
    dayLabel: data.day_label,
    tasks: data.tasks.map(toCamelTask),
    stats: toCamelStats(data.stats),
    totalScheduledMins: data.total_scheduled_mins,
    focusScore: data.focus_score,
    burnoutRisk: data.burnout_risk,
  };
}

export async function getTodaySchedule() {
  try {
    const data = await apiFetch("/schedule/today");
    return {
      dayLabel: data.day_label,
      tasks: data.tasks.map(toCamelTask),
      stats: toCamelStats(data.stats),
      totalScheduledMins: data.total_scheduled_mins,
      focusScore: data.focus_score,
      burnoutRisk: data.burnout_risk,
    };
  } catch (err) {
    if (err.message.includes("No schedule")) return null;
    throw err;
  }
}

export async function getProfile() {
  const data = await apiFetch("/profile/");
  return toCamelProfile(data);
}

export function toBackendProfile(p) {
  return {
    name: p.name,
    focus_peak_start: p.focusPeakStart ?? 8,
    focus_peak_end: p.focusPeakEnd ?? 11,
    avg_focus_mins: p.avgFocusMins ?? 55,
    duration_multiplier: p.durationMultiplier ?? 1.4,
    work_start_hour: p.workStartHour ?? 7,
    work_end_hour: p.workEndHour ?? 22,
  };
}

export { toCamelProfile, toCamelTask };
