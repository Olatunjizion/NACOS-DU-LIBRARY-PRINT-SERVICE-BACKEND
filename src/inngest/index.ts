import { and, eq, isNotNull } from "drizzle-orm";
import { Inngest } from "inngest";
import { authBot } from "../bots/auth-bot";
import { sendVerificatiomEmail } from "../config/emails";
import db from "../db";
import { PrintFile, User, users } from "../db/schemas";
import { formatCurrency } from "../utils";


export const inngest = new Inngest({
    id: 'nacos-lps'
})

const sendVerificatiomEmailFunction = inngest.createFunction(
    { id: 'send-verification-email', triggers: [{ event: 'emails/verification' }] },
    async ({ event, step }) => {
        await step.run('send-email', async () => {
            await sendVerificatiomEmail({
                email: event.data.email,
                firstName: event.data.firstName,
            }, event.data.verifyUrl,)
        })
        return { success: true }
    }
)

const sendNewPrintPaymentNotification = inngest.createFunction(
  {
    id: 'send-new-print-payment-notification',
    triggers: [{ event: 'notifications/print-payment' }],
  },
  async ({ event, step }) => {
    const libraryStaffs = await step.run('fetch-library-staff', async () => {
      return db
        .select()
        .from(users)
        .where(and(eq(users.role, 'library staff'), isNotNull(users.telegramId)))
    })

    const { user, ...rest } = event.data as PrintFile & { user: User }

    const message = `${user.lastName} ${user.firstName} just paid ${formatCurrency(
      (rest.amount || 0) / 100
    )} for "${rest.fileName}"`

    await Promise.all(
      libraryStaffs.map((s) =>
        step.run(`send-notification-${s.id}`, async () => {
          await authBot.api.sendMessage(s.telegramId!, message)
        })
      )
    )

    return { success: true, notified: libraryStaffs.length }
  }
)

const sendPrintingCompleteNotification = inngest.createFunction(
    { id: 'send-printing-complete-notification', triggers: [{ event: 'notifications/printing-complete' }] },
    async ({ event, step }) => {

        const { user , ...rest } = event.data as PrintFile & { user: User }

        await step.run('send-notification', async () => {
            await authBot.api.sendMessage(user.telegramId!, `Hi ${user.lastName} ${user.firstName} your file "${rest.fileName}" has been printed. Please proceed to the library to pick it up. Your pick up code is ${rest.pickupCode}`)
        })

        return { success: true }
    }
)

export const functions = [
    sendVerificatiomEmailFunction,
    sendNewPrintPaymentNotification,
    sendPrintingCompleteNotification
]