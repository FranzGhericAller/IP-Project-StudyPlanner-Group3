// ============================================================================
// lib/apiHelpers.js  (server only)
// Shared helpers for the API routes in app/api.
//
// Almost every route does the same four steps:
//   1. check who is logged in     -> getUserId()
//   2. read the JSON body         -> readJson()
//   3. validate it with Zod       -> schema.safeParse(body), then validationError()
//   4. read/save with Prisma      -> then return Response.json(...)
// The response helpers below keep the error format the same everywhere, so the
// browser (lib/callApi.js) can handle every error the same way.
// ============================================================================
import { auth } from "@/lib/auth";

// The logged-in user's id, or null if nobody is logged in.
// SECURITY: always take the user from the login cookie. Never trust a userId
// sent in the request body, because anyone can type any id there.
export async function getUserId() {
  const session = await auth();
  return session?.user?.id ?? null;
}

// The parsed JSON body, or null if the body is empty or not valid JSON.
export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Turns a Zod error into { fieldName: "message" } so each form can show the
// message under the right input. Only the first message per field is kept.
export function toFieldErrors(error) {
  const errors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

// Standard responses. The number is the HTTP status code:
// 400 = bad request, 401 = not logged in, 404 = not found, 500 = server error.
export const unauthorized = () => Response.json({ message: "Not signed in." }, { status: 401 });

export const badRequest = (message = "Invalid request.") =>
  Response.json({ message }, { status: 400 });

export const validationError = (error) =>
  Response.json({ errors: toFieldErrors(error) }, { status: 400 });

export const notFound = () => Response.json({ message: "Not found." }, { status: 404 });

export const serverError = (message = "Something went wrong. Try again.") =>
  Response.json({ message }, { status: 500 });
