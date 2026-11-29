// ============================================================================
// lib/auth.js
// Login setup, using Auth.js (also called NextAuth v5).
//
// Two ways to log in:
//   1. Email + password ("Credentials" provider). We check the password
//      against the bcrypt hash in users.passwordHash.
//   2. Google ("Google" provider). Google confirms who you are and also gives
//      us permission (tokens) to read/write your Google Calendar and Tasks.
//
// After logging in, the user is remembered with a signed cookie (a JWT).
// AUTH_SECRET in .env is the key used to sign that cookie.
//
// What this file exports:
//   handlers -> the /api/auth/* routes (see app/api/auth/[...nextauth]/route.js)
//   auth()   -> call it on the server to get the logged-in user (or null)
//   signIn / signOut -> server-side versions (the pages use next-auth/react's)
// ============================================================================
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validators";

// What we ask Google for:
//   openid email profile -> who you are (name, email, picture)
//   calendar.events      -> read and change events in your Google Calendar
//   tasks                -> read and change your Google Tasks
const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/tasks",
].join(" ");

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The adapter lets Auth.js save Google accounts in our database
  // (the `accounts` table holds the Google tokens for each user).
  adapter: PrismaAdapter(prisma),

  // Keep the login in a signed cookie (JWT) instead of a database session.
  // The Credentials provider only works with JWT sessions.
  session: { strategy: "jwt" },

  // Accept whatever address the app is opened on (localhost:3000, a classmate's
  // laptop IP, a hosting URL). Without this, `npm run build` + `npm start`
  // rejects every login with an "UntrustedHost" error; `npm run dev` hid it.
  trustHost: true,

  providers: [
    // Reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from .env automatically.
    Google({
      authorization: {
        params: {
          scope: GOOGLE_SCOPES,
          access_type: "offline", // also give us a refresh_token, so sync keeps working later
          prompt: "consent", // always show the consent screen, so Google re-sends the refresh_token
        },
      },
    }),

    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      // Runs when someone submits the login form.
      // Return a user object = logged in. Return null = "Invalid email or password".
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        // No such account, or an account that was made with Google (no password saved).
        if (!user?.passwordHash) return null;

        // bcrypt.compare hashes the typed password the same way and compares the results.
        const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!matches) return null;

        return { id: user.id, name: user.name, email: user.email, image: user.image };
      },
    }),
  ],

  // Use our own login page instead of Auth.js's built-in one.
  // Auth.js sends errors there as /login?error=SomeCode.
  pages: { signIn: "/login", error: "/login" },

  callbacks: {
    // The cookie stores the user's id as `token.sub`. Copy it onto the session
    // so the API routes can do `session.user.id`.
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },

  events: {
    // When someone signs in with Google again, Auth.js does not update the
    // saved tokens by itself. We do it here, so that a user who clicks
    // "Reconnect Google" really gets the new permissions (for example Tasks).
    async signIn({ account }) {
      if (account?.provider !== "google") return;
      await prisma.account.updateMany({
        where: { provider: "google", providerAccountId: account.providerAccountId },
        data: {
          access_token: account.access_token,
          refresh_token: account.refresh_token ?? undefined, // undefined = keep the old one
          expires_at: account.expires_at,
          scope: account.scope,
          id_token: account.id_token,
        },
      });
    },
  },
});
