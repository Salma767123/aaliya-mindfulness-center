/**
 * A short record of what administrators did: who, what kind of thing, when.
 * It never holds visitor data, passwords or the contents of a change.
 */
import { getDb, schema } from "./db/client";
import { describeError } from "./errors";

export async function audit(adminId: string | null, action: string, entity = "", entityId = "", summary = ""): Promise<void> {
  try {
    await getDb()
      .insert(schema.auditLog)
      .values({ adminId, action, entity, entityId, summary: summary.slice(0, 200) });
  } catch (error) {
    // The log is a convenience. Failing to write it must never fail the action itself.
    console.error("[audit] could not record:", describeError(error));
  }
}
