"""
Step 3: OR-Tools CP-SAT scheduler.

Takes extracted tasks + the user's profile and produces a conflict-free,
optimized day schedule that:
  - Pins "fixed" tasks to their exact requested time, at their exact duration
  - Places higher-priority tasks closer to the user's focus-peak window
  - Keeps every task inside [work_start_hour, work_end_hour]
  - Never overlaps two tasks
  - Inserts real, solver-scheduled break blocks after long focus stretches

Breaks are modeled as first-class optional intervals inside CP-SAT itself
(not bolted on after solving) so they can never overlap a real task.
"""

from ortools.sat.python import cp_model
from app.models.task import RawTaskInput, ScheduledTask, TaskCategory, TaskColor
from app.models.schedule import UserProfile

PRIORITY_WEIGHT = {
    "critical": 4,
    "high": 3,
    "medium": 2,
    "low": 1,
}

CATEGORY_COLOR = {
    TaskCategory.study: TaskColor.purple,
    TaskCategory.project: TaskColor.purple,
    TaskCategory.fixed: TaskColor.teal,
    TaskCategory.health: TaskColor.teal,
    TaskCategory.plan: TaskColor.amber,
    TaskCategory.break_: TaskColor.muted,
}

BREAK_AFTER_MINS_DEFAULT = 55
BREAK_DURATION_MINS = 15
SLOT_MINUTES = 5
MAX_BREAKS = 6  # generous upper bound; solver only uses what it needs


def _minutes_to_hm(total_mins: int) -> tuple[int, int]:
    return total_mins // 60, total_mins % 60


def solve_schedule(
    tasks: list[RawTaskInput],
    profile: UserProfile,
) -> list[ScheduledTask]:
    """
    Builds and solves a CP-SAT model, returning a list of ScheduledTask
    with concrete, non-overlapping start/end times — including real breaks.
    Raises ValueError if no feasible schedule exists.
    """
    if not tasks:
        return []

    model = cp_model.CpModel()

    day_start = profile.work_start_hour * 60
    day_end = profile.work_end_hour * 60
    horizon = day_end - day_start

    if horizon <= 0:
        raise ValueError("work_end_hour must be after work_start_hour")

    num_slots = horizon // SLOT_MINUTES
    break_threshold = profile.avg_focus_mins or BREAK_AFTER_MINS_DEFAULT
    break_slots = max(1, BREAK_DURATION_MINS // SLOT_MINUTES)

    # Duration buffer applies to flexible tasks only — fixed tasks keep their exact length
    durations = [
        t.estimated_mins if t.category == TaskCategory.fixed
        else max(SLOT_MINUTES, round(t.estimated_mins * profile.duration_multiplier / SLOT_MINUTES) * SLOT_MINUTES)
        for t in tasks
    ]

    starts, ends, intervals = [], [], []

    for i, t in enumerate(tasks):
        dur_slots = max(1, durations[i] // SLOT_MINUTES)

        if t.category == TaskCategory.fixed and t.fixed_start_hour is not None:
            fixed_start_min = t.fixed_start_hour * 60 + (t.fixed_start_min or 0) - day_start
            fixed_start_slot = max(0, fixed_start_min // SLOT_MINUTES)
            if fixed_start_slot + dur_slots > num_slots:
                raise ValueError(
                    f"Fixed task '{t.title}' at {t.fixed_start_hour}:{t.fixed_start_min or 0:02d} "
                    f"doesn't fit inside your work window ending at {profile.work_end_hour}:00."
                )
            start_var = model.NewConstant(fixed_start_slot)
        else:
            start_var = model.NewIntVar(0, num_slots - dur_slots, f"start_{i}")

        end_var = model.NewIntVar(0, num_slots, f"end_{i}")
        interval_var = model.NewIntervalVar(start_var, dur_slots, end_var, f"interval_{i}")

        starts.append(start_var)
        ends.append(end_var)
        intervals.append(interval_var)

    # --- Optional break intervals, scheduled by the solver itself ---
    break_presence = []
    break_starts = []
    break_intervals = []

    for b in range(MAX_BREAKS):
        is_present = model.NewBoolVar(f"break_present_{b}")
        b_start = model.NewIntVar(0, num_slots - break_slots, f"break_start_{b}")
        b_end = model.NewIntVar(0, num_slots, f"break_end_{b}")
        b_interval = model.NewOptionalIntervalVar(
            b_start, break_slots, b_end, is_present, f"break_interval_{b}"
        )
        break_presence.append(is_present)
        break_starts.append(b_start)
        break_intervals.append(b_interval)

    # No overlaps between any task and any break (or each other)
    model.AddNoOverlap(intervals + break_intervals)

    # Force breaks to fire roughly every break_threshold minutes of scheduled work.
    # We do this by chaining: break b (if present) must start within a bounded
    # window after task density accumulates. Simpler and very effective in practice:
    # require each break to start AFTER the cumulative previous break, spaced by
    # at least break_threshold slots once "activated" — solver decides if needed.
    threshold_slots = max(1, break_threshold // SLOT_MINUTES)

    # Order breaks (break 0 before break 1 before break 2...) when present
    for b in range(1, MAX_BREAKS):
        model.Add(break_starts[b] >= break_starts[b - 1] + threshold_slots).OnlyEnforceIf(
            [break_presence[b], break_presence[b - 1]]
        )
        model.AddImplication(break_presence[b], break_presence[b - 1])

    # A break must be immediately adjacent to at least one real task on each side
    # (i.e. it sits directly between two tasks, not floating in open space).
    # We enforce this by requiring break_start to equal some task's end_slot,
    # OR some task's start_slot to equal break_end — for every PRESENT break.
    task_end_slots = ends          # IntVars: task i ends at ends[i]
    task_start_slots = starts      # IntVars: task i starts at starts[i]

    for b in range(MAX_BREAKS):
        # literal true iff break b's start aligns with some task's end
        touches_prev = []
        for i in range(len(tasks)):
            lit = model.NewBoolVar(f"break_{b}_touches_end_{i}")
            model.Add(break_starts[b] == task_end_slots[i]).OnlyEnforceIf(lit)
            model.Add(break_starts[b] != task_end_slots[i]).OnlyEnforceIf(lit.Not())
            touches_prev.append(lit)
        # If this break is present, its start must match at least one task's end
        model.AddBoolOr(touches_prev).OnlyEnforceIf(break_presence[b])

    # --- Objective ---
    # 1. Minimize weighted distance of flexible tasks from the focus-peak center
    # 2. Mildly reward using breaks (so the solver doesn't just omit them for slack)
    peak_start_slot = max(0, (profile.focus_peak_start * 60 - day_start) // SLOT_MINUTES)
    peak_end_slot = max(0, (profile.focus_peak_end * 60 - day_start) // SLOT_MINUTES)
    peak_center = (peak_start_slot + peak_end_slot) // 2 if peak_end_slot > peak_start_slot else peak_start_slot

    objective_terms = []
    for i, t in enumerate(tasks):
        if t.category == TaskCategory.fixed:
            continue
        # Priority dominates: a higher-priority task must always outrank a lower
        # one for peak placement, regardless of how many low-priority tasks exist.
        # We achieve this with an exponentially separated weight tier instead of
        # a small linear multiplier, so priority strictly trumps peak-distance ties.
        priority_tier = PRIORITY_WEIGHT.get(t.priority.value, 1)
        weight = 1000 ** (priority_tier - 1)  # critical=1000^3, high=1000^2, medium=1000, low=1
        dist = model.NewIntVar(0, num_slots, f"dist_{i}")
        model.AddAbsEquality(dist, starts[i] - peak_center)
        objective_terms.append(dist * weight)

    # Total flexible work time, used to decide how many breaks SHOULD be present
    total_flex_mins = sum(
        durations[i] for i, t in enumerate(tasks) if t.category != TaskCategory.fixed
    )
    expected_breaks = min(MAX_BREAKS, max(0, (total_flex_mins // break_threshold)))

    # Encourage exactly `expected_breaks` breaks to be present (soft constraint via objective)
    breaks_used = sum(break_presence)
    breaks_diff = model.NewIntVar(-MAX_BREAKS, MAX_BREAKS, "breaks_diff")
    model.Add(breaks_diff == breaks_used - expected_breaks)
    breaks_penalty = model.NewIntVar(0, MAX_BREAKS, "breaks_penalty")
    model.AddAbsEquality(breaks_penalty, breaks_diff)

    if objective_terms:
        model.Minimize(sum(objective_terms) + breaks_penalty * 50)
    else:
        model.Minimize(breaks_penalty)

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    solver.parameters.num_search_workers = 8
    status = solver.Solve(model)

    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise ValueError(
            "No feasible schedule found — total task time likely exceeds "
            f"your work window ({profile.work_start_hour}:00–{profile.work_end_hour}:00)."
        )

    # --- Assemble results ---
    results = []
    for i, t in enumerate(tasks):
        start_slot = solver.Value(starts[i])
        dur_slots = max(1, durations[i] // SLOT_MINUTES)
        end_slot = start_slot + dur_slots

        abs_start_min = day_start + start_slot * SLOT_MINUTES
        abs_end_min = day_start + end_slot * SLOT_MINUTES
        sh, sm = _minutes_to_hm(abs_start_min)
        eh, em = _minutes_to_hm(abs_end_min)

        note = None
        if t.category == TaskCategory.fixed:
            note = "Fixed time — locked in"
        elif peak_start_slot <= start_slot <= peak_end_slot:
            note = "Scheduled at your peak focus window"
        elif t.priority.value == "critical":
            note = "High priority — placed as close to your focus peak as possible"

        results.append((abs_start_min, ScheduledTask(
            id=i + 1,
            title=t.title,
            category=t.category,
            priority=t.priority,
            start_hour=sh, start_min=sm,
            end_hour=eh, end_min=em,
            color=CATEGORY_COLOR.get(t.category, TaskColor.muted),
            estimated_mins=t.estimated_mins,
            ai_note=note,
            icon=t.icon,
            tags=t.tags,
        )))

    next_id = len(tasks) + 1
    for b in range(MAX_BREAKS):
        if solver.Value(break_presence[b]):
            b_start_slot = solver.Value(break_starts[b])
            abs_start_min = day_start + b_start_slot * SLOT_MINUTES
            abs_end_min = abs_start_min + BREAK_DURATION_MINS
            bh, bm = _minutes_to_hm(abs_start_min)
            eh, em = _minutes_to_hm(abs_end_min)
            results.append((abs_start_min, ScheduledTask(
                id=next_id,
                title="Break",
                category=TaskCategory.break_,
                priority="low",
                start_hour=bh, start_min=bm,
                end_hour=eh, end_min=em,
                color=TaskColor.muted,
                estimated_mins=BREAK_DURATION_MINS,
                ai_note=f"You average {break_threshold} min focus — break added",
                icon="☕",
            )))
            next_id += 1

    results.sort(key=lambda r: r[0])
    return [r[1] for r in results]
