import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { cvs } from "../db/schema.js";
import type { CvContent } from "./cv.schema.js";

export type CvRecord = typeof cvs.$inferSelect;
export type NewCv = Pick<CvRecord, "fileName" | "fileSize" | "content" | "parseReport">;

/** Every query filters by owner, so one visitor can never reach the CV of another. */
export function createCvRepository(db: Database) {
    const owned = (userId: string, id: string) => and(eq(cvs.id, id), eq(cvs.userId, userId));

    return {
        async create(userId: string, cv: NewCv): Promise<CvRecord> {
            const [record] = await db
                .insert(cvs)
                .values({ ...cv, userId })
                .returning();
            return record!;
        },

        list(userId: string) {
            return db
                .select({
                    id: cvs.id,
                    fileName: cvs.fileName,
                    fileSize: cvs.fileSize,
                    createdAt: cvs.createdAt,
                    updatedAt: cvs.updatedAt,
                })
                .from(cvs)
                .where(eq(cvs.userId, userId))
                .orderBy(desc(cvs.updatedAt))
                .limit(50);
        },

        async find(userId: string, id: string): Promise<CvRecord | undefined> {
            const [record] = await db.select().from(cvs).where(owned(userId, id));
            return record;
        },

        async updateContent(
            userId: string,
            id: string,
            content: CvContent,
        ): Promise<CvRecord | undefined> {
            const [record] = await db
                .update(cvs)
                .set({ content, updatedAt: new Date() })
                .where(owned(userId, id))
                .returning();
            return record;
        },

        async remove(userId: string, id: string): Promise<boolean> {
            const removed = await db.delete(cvs).where(owned(userId, id)).returning({ id: cvs.id });
            return removed.length > 0;
        },
    };
}

export type CvRepository = ReturnType<typeof createCvRepository>;
