// components/common/GoogleBadge.js
// The small "G" tag that means "this task/event is linked to Google".
// Used in the task list, the calendar, the Today page and the side panel.
export default function GoogleBadge({ title = "Synced with Google" }) {
  return (
    <span
      title={title}
      className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-blue-700 dark:bg-blue-950 dark:text-blue-300"
    >
      G
    </span>
  );
}
