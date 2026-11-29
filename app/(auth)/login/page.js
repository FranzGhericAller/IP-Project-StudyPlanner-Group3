// /login
// A server component: it reads ?error=... from the URL and hands it to the
// form. Auth.js sends people here with an error code when Google sign-in fails
// (see `pages` in lib/auth.js). The form itself is in components/auth/LoginForm.js.
import LoginForm from "@/components/auth/LoginForm";

export default async function LoginPage({ searchParams }) {
  const { error } = await searchParams; // searchParams is a Promise in Next.js 16
  return <LoginForm errorCode={typeof error === "string" ? error : ""} />;
}
