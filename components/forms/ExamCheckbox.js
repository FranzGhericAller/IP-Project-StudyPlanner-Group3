"use client";
// components/forms/ExamCheckbox.js
// The "This is an exam" checkbox, shared by TaskForm and EventForm.
// Exams show up in the countdown on the Today page.
// onChange receives true/false (not the click event), so the forms can just do
// onChange={(isExam) => setForm({ ...form, isExam })}.
export default function ExamCheckbox({ checked, onChange, hint }) {
  return (
    <label htmlFor="isExam" className="mb-4 flex cursor-pointer items-start gap-2.5">
      <input
        id="isExam"
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-neutral-300 dark:border-neutral-600 accent-blue-600"
      />
      <span>
        <span className="block text-sm font-medium">This is an exam</span>
        {hint ? <span className="block text-xs text-inksoft">{hint}</span> : null}
      </span>
    </label>
  );
}
