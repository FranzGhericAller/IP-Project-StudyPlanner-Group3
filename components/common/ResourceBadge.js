// components/common/ResourceBadge.js
// The small "Drive" / "File" tag shown next to an attachment, plus resourceHref(),
// which gives the link an attachment should open.

export default function ResourceBadge({ provider }) {
  const drive = provider === "DRIVE";
  return (
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
        drive
          ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
          : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
      }`}
    >
      {drive ? "Drive" : "File"}
    </span>
  );
}

// Drive links open Google directly. Uploaded files open through our own
// login-checked route, so only their owner can see them.
export function resourceHref(r) {
  return r.provider === "LOCAL" ? `/api/resources/${r.id}/file` : r.url;
}
