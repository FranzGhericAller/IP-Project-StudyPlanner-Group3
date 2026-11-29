// /api/auth/*  (GET and POST)
// All of Auth.js's own routes: sign in, sign out, the Google callback, the
// session check, etc. The real setup is in lib/auth.js; this file only plugs it in.
// The [...nextauth] folder name means "match any path after /api/auth/".
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
