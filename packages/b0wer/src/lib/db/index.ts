import type { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import * as schema from "~/lib/db/schema";

export * from "~/lib/db/schema";

export const createDatabase = (client: SQL) => drizzle(client, { schema });
export type Database = ReturnType<typeof createDatabase>;
