"use client";
// ============================================================================
// components/auth/LoginForm.js  (used by app/(auth)/login/page.js)
// Email + password login, plus "Continue with Google".
// "use client" = this runs in the browser, because it has state and click handlers.
// ============================================================================
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import AuthLayout from "@/components/auth/AuthLayout";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import Field from "@/components/forms/Field";
import Alert from "@/components/common/Alert";
import { inputClass } from "@/lib/ui";

// Auth.js error codes (from /login?error=...) -> messages a student understands.
const GOOGLE_ERRORS = {
  OAuthAccountNotLinked:
    "This email already has a password account. Sign in with your email and password, then use Connect Google on the dashboard.",
  AccessDenied: "Google sign-in was cancelled.",
  Configuration:
    "Sign-in is not set up correctly on the server. Check AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET in .env.",
};

function messageFor(code) {
  if (!code) return "";
  return GOOGLE_ERRORS[code] ?? "Could not sign in with Google. Try again.";
}

export default function LoginForm({ errorCode = "" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({}); // messages under each input
  const [formError, setFormError] = useState(messageFor(errorCode)); // message box above the button
  const [loading, setLoading] = useState(false);

  // Quick checks in the browser, so obvious mistakes don't need a round trip.
  // The server checks again with Zod (lib/validators.js), because the browser can't be trusted.
  function validate() {
    const found = {};
    if (!email.trim()) found.email = "Email is required.";
    else if (!/^\S+@\S+\.\S+$/.test(email)) found.email = "Enter a valid email address.";
    if (!password) found.password = "Password is required.";
    return found;
  }

  async function handleSubmit(e) {
    e.preventDefault(); // stop the browser's normal full-page form submit
    const found = validate();
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    // Calls the Credentials provider's authorize() in lib/auth.js.
    // redirect: false = give us the result instead of reloading the page.
    const res = await signIn("credentials", {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
    });
    setLoading(false);

    if (res?.error) {
      setFormError("Invalid email or password.");
      return;
    }
    router.push("/");
    router.refresh(); // re-run the server components so they see the new login
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your schedule, tasks, and resources."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-blue-600 dark:text-blue-400 hover:underline">
            Register
          </Link>
        </>
      }
    >
      {/* Sends you to Google, then back to "/" (or back here with ?error=...) */}
      <GoogleButton onClick={() => signIn("google", { callbackUrl: "/" })} />

      <div className="my-5 flex items-center gap-3 text-xs text-inksoft">
        <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
        or sign in with email
        <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
      </div>

      {/* noValidate: use our own messages instead of the browser's pop-ups */}
      <form onSubmit={handleSubmit} noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@school.edu"
            className={`${inputClass} ${errors.email ? "border-rose-400 dark:border-rose-500" : ""}`}
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            error={errors.password}
          />
        </Field>

        <Alert>{formError}</Alert>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-blue-700 dark:bg-blue-600 text-white px-4 py-2.5 text-sm font-medium hover:bg-blue-800 dark:hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthLayout>
  );
}
