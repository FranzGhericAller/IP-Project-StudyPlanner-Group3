"use client";
// components/auth/PasswordInput.js
// A password box with a Show/Hide button. Switching the input's type between
// "password" (dots) and "text" (readable) is all it takes.
import { useState } from "react";
import { inputClass } from "@/lib/ui";

export default function PasswordInput({ id, value, onChange, placeholder, autoComplete, error }) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${inputClass} pr-16 ${error ? "border-rose-400 dark:border-rose-500" : ""}`}
      />
      <button
        type="button" // not "submit", so clicking it doesn't send the form
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-inksoft hover:text-ink"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}
