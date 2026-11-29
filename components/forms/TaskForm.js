"use client";
// ============================================================================
// components/forms/TaskForm.js
// ONE form for both "Add task" and "Edit task":
//   no taskId -> Add:  POST /api/tasks
//   taskId    -> Edit: PUT  /api/tasks/:id   (initial = the saved values)
// ============================================================================
import { useState } from "react";
import { useRouter } from "next/navigation";
import FormPage from "@/components/forms/FormPage";
import Field from "@/components/forms/Field";
import ExamCheckbox from "@/components/forms/ExamCheckbox";
import { callApi } from "@/lib/callApi";
import { toLocalInput } from "@/lib/format";
import { inputClass, priorityLabels, priorityStyles } from "@/lib/ui";

export default function TaskForm({ taskId, initial }) {
  const editing = Boolean(taskId);
  const router = useRouter();

  // All the inputs live in one state object.
  const [form, setForm] = useState({
    title: initial?.title ?? "",
    subject: initial?.subject ?? "",
    dueAt: toLocalInput(initial?.dueAt), // ISO -> "2026-11-20T14:30" for the date picker
    priority: initial?.priority ?? "MED",
    notes: initial?.notes ?? "",
    isExam: initial?.isExam ?? false,
  });
  const [errors, setErrors] = useState({}); // messages under each input
  const [formError, setFormError] = useState(""); // message box above the buttons
  const [loading, setLoading] = useState(false);

  // update("title") returns an onChange handler that saves that one field.
  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setFormError("");

    if (!form.title.trim()) {
      setErrors({ title: "Task name is required." });
      return;
    }

    setLoading(true);
    const { ok, data } = await callApi(editing ? `/api/tasks/${taskId}` : "/api/tasks", editing ? "PUT" : "POST", {
      ...form,
      // the date picker gives local time without a timezone; turn it into a real ISO date
      dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : "",
    });
    setLoading(false);

    if (!ok) {
      if (data.errors) setErrors(data.errors); // Zod messages from the server
      else setFormError(data.message || "Something went wrong. Try again.");
      return;
    }
    router.push("/");
    router.refresh(); // reload the dashboard's server data so the change shows
  }

  return (
    <FormPage
      pageTitle={editing ? "Edit Task" : "Add New Task"}
      heading={editing ? "Edit your task" : "Create a Task"}
      onSubmit={handleSubmit}
      error={formError}
      loading={loading}
      submitLabel={editing ? "Save Changes" : "Save Task"}
    >
      <Field label="Task Name" htmlFor="title" error={errors.title}>
        <input
          id="title"
          value={form.title}
          onChange={update("title")}
          placeholder="e.g. Exam Preparation"
          className={`${inputClass} ${errors.title ? "border-rose-400 dark:border-rose-500" : ""}`}
        />
      </Field>

      <Field label="Subject" htmlFor="subject" error={errors.subject}>
        <input
          id="subject"
          value={form.subject}
          onChange={update("subject")}
          placeholder="e.g. Programming, Web Development, etc."
          className={inputClass}
        />
      </Field>

      <Field label="Due Date" htmlFor="dueAt" error={errors.dueAt}>
        <input
          id="dueAt"
          type="datetime-local"
          value={form.dueAt}
          onChange={update("dueAt")}
          suppressHydrationWarning // the server and browser may format the time differently
          className={`${inputClass} dark:[color-scheme:dark] ${errors.dueAt ? "border-rose-400 dark:border-rose-500" : ""}`}
        />
      </Field>

      <p className="-mt-2 mb-4 text-xs text-inksoft">Google Tasks only keeps the date. The time stays in this planner.</p>

      {/* priority: three buttons that work like radio buttons */}
      <p className="block text-sm font-medium mb-2">Priority</p>
      <div className="flex gap-2 mb-4" role="radiogroup" aria-label="Priority">
        {Object.keys(priorityStyles).map((p) => {
          const style = priorityStyles[p];
          const selected = form.priority === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setForm({ ...form, priority: p })}
              className={`text-xs px-3 py-1.5 rounded-full border ${style.bg} ${style.text} ${
                selected ? `${style.border} ring-2 ring-offset-1 dark:ring-offset-neutral-900` : "border-transparent"
              }`}
            >
              {priorityLabels[p]}
            </button>
          );
        })}
      </div>

      <ExamCheckbox
        checked={form.isExam}
        onChange={(isExam) => setForm({ ...form, isExam })}
        hint="Shows in the Exam countdown on the Today page. Needs a due date."
      />

      <Field label="Notes" htmlFor="notes" error={errors.notes}>
        <textarea
          id="notes"
          rows={3}
          value={form.notes}
          onChange={update("notes")}
          placeholder="Optional notes about this task..."
          className={inputClass}
        />
      </Field>
    </FormPage>
  );
}
