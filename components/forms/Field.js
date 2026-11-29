// components/forms/Field.js
// One form row: a label, the input (passed as children), and an error message
// under it when there is one. htmlFor must match the input's id, so clicking
// the label focuses the input.
export default function Field({ label, htmlFor, error, children }) {
  return (
    <div className="mb-4">
      <label htmlFor={htmlFor} className="block text-sm font-medium mb-1">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}
