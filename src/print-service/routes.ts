import Elysia from "elysia";
import filesRoutes from "../files/routes";
import { authPlugin } from "../auth/plugin";
import { createSuccessResponse } from "../utils";
import z from "zod";
import db from "../db";
import { printerStatus } from "../db/schemas";


export default new Elysia({
    prefix: '/print-service',
    tags: ['Print Service']
})
    .use(authPlugin)
    .get(
        '/status',
        async () => {

            const record = await db.query.printerStatus.findFirst()

            return createSuccessResponse(
                record,
                "Printer status retrieved successfully"
            )
        },
        {
            auth: true
        }
    )
    .patch(
        '/status',
        async ({ body }) => {
            const [updated] = await db.update(printerStatus).set({
                ...body
            }).returning()

            return createSuccessResponse(
                updated,
                "Printer status updated successfully"
            )
        },
        {
            auth: ['library staff'],
            body: z.object({
                status: z.enum(['active', 'inactive'])
            })
        }
    )
    .use(filesRoutes)