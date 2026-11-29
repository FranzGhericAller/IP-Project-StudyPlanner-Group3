"use client";
// components/common/Providers.js
// Makes the logged-in user available to every client component through
// useSession() (from next-auth/react). Used once, in app/(app)/layout.js.
// The session is passed in from the server, so the browser doesn't have to
// ask for it again on page load.
import { SessionProvider } from "next-auth/react";

export default function Providers({ session, children }) {
  return <SessionProvider session={session}>{children}</SessionProvider>;
}
