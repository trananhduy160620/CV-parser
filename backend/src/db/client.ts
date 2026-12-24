import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema.js";

/** Driver-independent type: node-postgres in the app, in-process PGlite in the tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export function connect(databaseUrl: string) {
    const pool = new Pool({ connectionString: databaseUrl, max: 5 });
    return { db: drizzle(pool, { schema }), pool };
}
