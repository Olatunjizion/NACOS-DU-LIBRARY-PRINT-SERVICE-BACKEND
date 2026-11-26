import Elysia from "elysia";
import { webhookCallback } from "grammy";
import { authBot } from "../bots/auth-bot";
import env from "../config/env";
import { paystackPlugin } from "../paystack/plugin";
import { createSuccessResponse } from "../utils";
import db from "../db";
import { files } from "../db/schemas";
import { and, eq } from "drizzle-orm";
import { inngest } from "../inngest";



export default new Elysia({
    prefix: 'webhooks',
    tags: ['Webhooks']
})
    .use(paystackPlugin)

    .post('/auth-bot', webhookCallback(authBot, 'elysia', { secretToken: env.TELEGRAM_BOT_SECRET_TOKEN }))
    .post(
        '/paystack',
        async ({ event: { event, data } }) => {

            if (event == 'charge.success') {
                const [file] = await db.update(files).set({
                    status: 'in queue',
                    paymentCompletedAt: new Date(),
                }).where(
                    and(
                        eq(files.id, data.metadata.fileId),
                        eq(files.status, 'awaiting payment')
                    )
                ).returning()

                if (!file) {
                    console.log("Couldn't update file payment status. File not found")
                } else {

                    const user = await db.query.users.findFirst({
                        where: {
                            id: file.uploadedBy
                        }
                    })

                    if(user){
                        await inngest.send({
                            name: 'notifications/print-payment',
                            data: {...file , user}
                        })
                    }
                }
            }

            return createSuccessResponse({ receieved: true }, "Webhook processed successfully")
        },
        {
            verifyPaystackWebhook: true,
            parse: 'text',
        }
    )