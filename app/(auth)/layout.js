// app/(auth)/layout.js
// Wraps /login and /register. If you are already logged in, there is nothing
// to do here, so you are sent straight to the dashboard.
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function AuthGroupLayout({ children }) {
  const session = await auth();
  if (session?.user) redirect("/");

  return children;
}
