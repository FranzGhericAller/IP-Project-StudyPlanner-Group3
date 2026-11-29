// POST /api/register
// Creates an account with email + password. No login needed (you don't have an
// account yet). The register page logs you in right after this succeeds.
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validators";
import { readJson, badRequest, validationError, serverError } from "@/lib/apiHelpers";

// 409 Conflict = that email is already used
const emailTaken = () =>
  Response.json({ errors: { email: "An account with this email already exists." } }, { status: 409 });

export async function POST(request) {
  const body = await readJson(request);
  if (!body) return badRequest();

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const { name, email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return emailTaken();

  try {
    // Never save the real password, only its bcrypt hash. 12 = how much work
    // bcrypt does; higher is slower to crack (and slower to check).
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({ data: { name, email, passwordHash } });
    return Response.json({ ok: true }, { status: 201 }); // 201 = created
  } catch (e) {
    // P2002 = Prisma's "unique rule broken". Happens if two people register the
    // same email at the exact same moment (after our check above passed).
    if (e?.code === "P2002") return emailTaken();
    console.error("Register failed:", e);
    return serverError();
  }
}
