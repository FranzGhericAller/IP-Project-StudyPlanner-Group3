// ============================================================================
// lib/subjects.js  (server only)
// Subjects are typed as plain text in the forms ("Web Dev"). This turns the
// name into the id of a row in the `subjects` table, creating it if it's new.
// ============================================================================
import { prisma } from "@/lib/db";

// Returns the subject id, or null when the name is blank (= no subject).
export async function getSubjectId(userId, name) {
  const clean = name?.trim();
  if (!clean) return null;

  // upsert = "update if it exists, otherwise create". The (userId, name) pair is
  // unique in the schema, so each user has at most one "Web Dev".
  const subject = await prisma.subject.upsert({
    where: { userId_name: { userId, name: clean } },
    update: {}, // already exists: change nothing
    create: { userId, name: clean },
  });
  return subject.id;
}
