// ============================================================================
// app/(app)/layout.js
// Wraps every page for LOGGED-IN users (/, /today, /progress, /resources,
// /settings and the add/edit forms). Not logged in -> sent to /login.
//
// It also holds two "providers" (React context) that all these pages share:
//   Providers          -> lets client components call useSession()
//   StudyTimerProvider -> the study timer, so a running timer follows you from
//                         page to page (StudyTimerBar is the floating timer)
// ============================================================================
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import Providers from "@/components/common/Providers";
import StudyTimerProvider from "@/components/study/StudyTimerProvider";
import StudyTimerBar from "@/components/study/StudyTimerBar";

export default async function AppLayout({ children }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <Providers session={session}>
      <StudyTimerProvider>
        {children}
        <StudyTimerBar />
      </StudyTimerProvider>
    </Providers>
  );
}
