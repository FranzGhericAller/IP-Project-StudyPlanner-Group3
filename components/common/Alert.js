// components/common/Alert.js
// A message box: red for errors (the default), blue for info.
// Renders nothing when there's no message, so you can always write <Alert>{error}</Alert>.
export default function Alert({ type = "error", children }) {
  if (!children) return null;

  const colors =
    type === "error"
      ? "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/60 dark:border-rose-900 dark:text-rose-300"
      : "bg-blue-50 border-blue-100 text-blue-700 dark:bg-blue-950/60 dark:border-blue-900 dark:text-blue-300";

  return (
    <div role={type === "error" ? "alert" : "status"} className={`mb-4 rounded-md border px-3 py-2 text-sm ${colors}`}>
      {children}
    </div>
  );
}
