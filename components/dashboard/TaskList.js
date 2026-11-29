"use client";
// ============================================================================
// components/dashboard/TaskList.js
// The "Task Manager" in the dashboard sidebar:
//   - quick-add box (type a title, press Enter)
//   - open tasks: click the circle to complete, the name to open details,
//     ✎ to edit, ✕ to delete
//   - "Completed" list (click the circle to reopen)
//   - an "Undo" bar for a few seconds after you complete a task
// After every change we call router.refresh(), which re-runs the dashboard's
// server component, so the list, calendar and progress all update together.
// ============================================================================
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GoogleBadge from "@/components/common/GoogleBadge";
import Alert from "@/components/common/Alert";
import { callApi } from "@/lib/callApi";
import { inputClass, priorityLabels, priorityStyles } from "@/lib/ui";

// "Nov 20", and whether that day is already over.
function dueInfo(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return {
    text: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    overdue: d.getTime() < new Date().setHours(0, 0, 0, 0), // before today's midnight
  };
}

// One task line.
function Row({ task, done, busy, onToggle, onDelete, onOpen }) {
  const due = dueInfo(task.dueAt);
  return (
    <li className={`flex items-center gap-2 text-sm ${busy ? "opacity-50" : ""}`}>
      {/* the circle: its border color is the priority */}
      <button
        type="button"
        onClick={() => onToggle(task)}
        disabled={busy}
        aria-label={done ? "Mark as not done" : "Mark as done"}
        title={done ? "Completed. Click to reopen." : `${priorityLabels[task.priority]} priority. Click to mark as done.`}
        className={`h-4 w-4 shrink-0 rounded-full border-2 ${priorityStyles[task.priority].border} ${
          done ? "bg-neutral-300 dark:bg-neutral-600" : ""
        }`}
      />
      <button
        type="button"
        onClick={() => onOpen?.(task)}
        title="Open details"
        className="min-w-0 flex-1 text-left hover:text-blue-700 dark:hover:text-blue-400"
      >
        <span className={`flex items-center gap-1.5 ${done ? "text-inksoft line-through" : ""}`}>
          <span className="truncate">{task.name}</span>
          {task.linked && <GoogleBadge />}
        </span>
        {(task.subject || (due && !done)) && (
          <span className="flex gap-1 text-xs text-inksoft">
            {task.subject && <span className="truncate">{task.subject}</span>}
            {due && !done && (
              // suppressHydrationWarning: the server and browser may be in different timezones
              <span suppressHydrationWarning className={due.overdue ? "text-rose-600 dark:text-rose-400" : ""}>
                {task.subject ? "· " : ""}Due {due.text}
              </span>
            )}
          </span>
        )}
      </button>
      <Link
        href={`/tasks/${task.id}/edit`}
        aria-label={`Edit ${task.name}`}
        title="Edit"
        className="text-inksoft hover:text-blue-600 dark:hover:text-blue-400"
      >
        ✎
      </Link>
      <button
        type="button"
        onClick={() => onDelete(task)}
        disabled={busy}
        aria-label={`Delete ${task.name}`}
        title="Delete"
        className="text-inksoft hover:text-rose-600 dark:hover:text-rose-400"
      >
        ✕
      </button>
    </li>
  );
}

export default function TaskList({ tasks, completedTasks = [], onOpen }) {
  const router = useRouter();
  const [newTitle, setNewTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null); // the task with a request in progress
  const [error, setError] = useState("");
  const [undo, setUndo] = useState(null); // { id, name } of the task just completed
  const undoTimer = useRef(null); // a ref keeps the timer id without causing re-renders

  // When the component goes away, cancel the pending "hide Undo" timer.
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  // Quick add: just a title, priority Med, no due date.
  async function addTask(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    setAdding(true);
    setError("");
    const { ok, data } = await callApi("/api/tasks", "POST", { title, priority: "MED" });
    setAdding(false);

    if (!ok) {
      setError(data.errors?.title || data.message || "Could not add the task.");
      return;
    }
    setNewTitle("");
    router.refresh();
  }

  function showUndo(task) {
    clearTimeout(undoTimer.current);
    setUndo({ id: task.id, name: task.name });
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  }

  // PATCH the status. Returns true if it worked.
  async function setStatus(task, status) {
    setBusyId(task.id);
    setError("");
    const { ok, data } = await callApi(`/api/tasks/${task.id}`, "PATCH", { status });
    setBusyId(null);

    if (!ok) {
      setError(data.message || "Could not update the task.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function completeTask(task) {
    if (await setStatus(task, "DONE")) showUndo(task);
  }

  async function reopenTask(task) {
    await setStatus(task, "TODO");
  }

  async function undoComplete() {
    if (!undo) return;
    clearTimeout(undoTimer.current);
    const { id, name } = undo;
    setUndo(null);
    await setStatus({ id, name }, "TODO");
  }

  async function deleteTask(task) {
    const linked = task.linked ? " It will also be deleted from Google Tasks." : "";
    if (!window.confirm(`Delete "${task.name}"?${linked}`)) return;

    setBusyId(task.id);
    setError("");
    const { ok, data } = await callApi(`/api/tasks/${task.id}`, "DELETE");
    setBusyId(null);

    if (!ok) {
      setError(data.message || "Could not delete the task.");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <h2 className="font-semibold mb-3">Task Manager</h2>

      <form onSubmit={addTask}>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          disabled={adding}
          maxLength={191}
          placeholder="+ Add new task... (press Enter)"
          aria-label="Quick add task"
          className={`${inputClass} mb-3 disabled:opacity-60`}
        />
      </form>

      <Alert>{error}</Alert>

      {undo && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between gap-2 rounded-md bg-neutral-900 dark:bg-neutral-800 px-3 py-2 text-xs text-white"
        >
          <span className="min-w-0 truncate">Completed &quot;{undo.name}&quot;</span>
          <button type="button" onClick={undoComplete} className="shrink-0 font-semibold text-blue-300 hover:text-blue-200">
            Undo
          </button>
        </div>
      )}

      {tasks.length === 0 ? (
        <p className="text-sm text-inksoft">No open tasks. Add one above.</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => (
            <Row
              key={task.id}
              task={task}
              done={false}
              busy={busyId === task.id}
              onToggle={completeTask}
              onDelete={deleteTask}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}

      <Link
        href="/tasks/new"
        className="block mt-3 text-center text-sm border border-neutral-300 dark:border-neutral-700 rounded-[10px] py-1.5 text-inksoft hover:bg-neutral-50 dark:hover:bg-neutral-800"
      >
        + Add Task
      </Link>

      {completedTasks.length > 0 && (
        // <details> is a built-in open/close section; no JavaScript needed
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-inksoft hover:text-ink">
            Completed ({completedTasks.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {completedTasks.map((task) => (
              <Row
                key={task.id}
                task={task}
                done
                busy={busyId === task.id}
                onToggle={reopenTask}
                onDelete={deleteTask}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
