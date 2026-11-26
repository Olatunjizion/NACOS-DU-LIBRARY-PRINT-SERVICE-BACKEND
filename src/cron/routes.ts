import Elysia from "elysia";
import env from "../config/env";
import { storagePlugin } from "../storage/plugin";
import { and, inArray, lt, notInArray, or } from "drizzle-orm";
import { files } from "../db/schemas";
import db from "../db";

const DAY = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 100;
const MAX_BATCHES = 20;


const SHORT_LIVED: (typeof files.$inferSelect['status'])[] = ['pending upload', 'upload failed'];

const PROTECTED: (typeof files.$inferSelect['status'])[] = ['in queue'];


const cronRoutes = new Elysia({
    prefix: '/cron'
})
    .use(storagePlugin)
    .macro({
        cronAuth: {
            resolve({ headers, status }) {
                const token = headers.authorization?.replace('Bearer ', '')

                if (!token) return status(400, "Missing Token")

                if (token !== env.CRON_SECRET) return status(400, "Invalid Token")

                return {}
            }
        }
    })
    .get(
        '/delete-old-files',
        async ({ storage: { client } }) => {
            const dayAgo = new Date(Date.now() - DAY);
            const weekAgo = new Date(Date.now() - 7 * DAY);

            const expired = or(
                and(inArray(files.status, SHORT_LIVED), lt(files.createdAt, dayAgo)),
                and(
                    notInArray(files.status, [...SHORT_LIVED, ...PROTECTED]),
                    lt(files.createdAt, weekAgo),
                ),
            );

            let deleted = 0;
            let failed = 0;

            for (let i = 0; i < MAX_BATCHES; i++) {
                const batch = await db
                    .select({ id: files.id, key: files.key })
                    .from(files)
                    .where(expired)
                    .limit(BATCH_SIZE);

                if (batch.length === 0) break;

                const results = await Promise.allSettled(
                    batch.map((f) => client.delete(f.key)),
                );

                const doneIds = batch
                    .filter((_, idx) => results[idx]?.status === 'fulfilled')
                    .map((f) => f.id);

                if (doneIds.length > 0) {
                    await db.delete(files).where(inArray(files.id, doneIds));
                }

                deleted += doneIds.length;
                failed += batch.length - doneIds.length;

                if (doneIds.length === 0) break;
            }

            return { deleted, failed };
        },
        { cronAuth: true, storage: true },
    );




export default cronRoutes