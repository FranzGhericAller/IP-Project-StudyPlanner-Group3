// GET /api/health
// Quick check that the API can reach the database. Open
// http://localhost:3000/api/health: { "ok": true } means everything is connected.
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic"; // never cache: always check live

export async function GET() {
  try {
    const users = await prisma.user.count(); // any small query proves the connection works
    return Response.json({ ok: true, database: "connected", users });
  } catch (e) {
    console.error("Health check failed:", e);
    return Response.json(
      {
        ok: false,
        database: "not reachable",
        message: "Check DATABASE_URL in .env and that MySQL is running.",
      },
      { status: 500 }
    );
  }
}
