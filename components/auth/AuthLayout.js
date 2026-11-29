// components/auth/AuthLayout.js
// The shared look of /login and /register: a dark welcome panel on the left
// (hidden on phones) and the form card on the right.
//   title, subtitle -> top of the card
//   children        -> the form
//   footer          -> the line under the card ("Don't have an account? Register")
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <aside className="hidden md:flex flex-col justify-between bg-neutral-900 dark:bg-neutral-950 dark:border-r dark:border-neutral-800 text-white p-10">
        <div className="text-lg font-semibold">Study Planner</div>

        <div>
          <h2 className="text-3xl font-semibold leading-tight">
            Plan your study week,
            <br />
            all in one place.
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-neutral-300">
            <li className="flex items-start gap-3">
              <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-400" />
              Sync your classes and meetings from Google Calendar.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-1.5 h-2 w-2 rounded-full bg-rose-400" />
              Track tasks by priority and never miss a deadline.
            </li>
          </ul>
        </div>

        <p className="text-xs text-neutral-500">Integrative Programming Project</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="md:hidden mb-6 text-center text-lg font-semibold">Study Planner</div>

          <div className="bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 p-8">
            <h1 className="text-xl font-semibold">{title}</h1>
            <p className="mt-1 mb-6 text-sm text-inksoft">{subtitle}</p>
            {children}
          </div>

          <p className="mt-4 text-center text-sm text-inksoft">{footer}</p>
        </div>
      </main>
    </div>
  );
}
