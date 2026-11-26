import { Bot, CommandContext, Context } from "grammy"
import env from "../config/env"
import db from "../db"
import { users } from "../db/schemas"
import { parseEmail } from "../utils"
import { eq } from "drizzle-orm"

export const authBot = new Bot(env.TELEGRAM_BOT_TOKEN)

const authenticate = async (ctx: CommandContext<Context> , email?: string | null) => {

    if(!email) return ctx.reply("Please send your email: /authenticate you@example.com");

    if (ctx.chat.type !== "private") {
        return ctx.reply("This bot is only available in private chats")
    }

    if (!ctx.from) return ctx.reply("Oops. I cannot identify who you are.")

    const { id, username, is_bot } = ctx.from

    if (is_bot) return ctx.reply("Why is a bot trying to talk to me?")

    const placeholder = await ctx.reply("Attempting connection...", {
        link_preview_options: {
            is_disabled: true,
        }
    })

    try {
        const [existingUser] = await db.update(users).set({
            telegramId: id,
            username,
        }).where(
            eq(users.email , email)
        ).returning()

        let userId: string
        let message: string

        if (!existingUser) {
            message = `Seems like you don't have an account. Visit ${env.FRONTEND_URL + '/auth'} to create your account`
        } else {
            userId = existingUser.id
            message = `Hello ${existingUser.lastName} ${existingUser.firstName}. Your telegram has been connected successfully`
        }

        return await ctx.api.editMessageText(
            placeholder.chat.id,
            placeholder.message_id,
            message,
            {
                link_preview_options: {
                    is_disabled: true,
                }
            }
        )
    } catch (error) {
        console.error("Connection failed:", error)

        return ctx.api.editMessageText(
            placeholder.chat.id,
            placeholder.message_id,
            "Something went wrong while trying to connect your telegram. Please try again.",
        )
    }
}

authBot.command("start", async (ctx) => {
  const payload = ctx.match;

  if (payload.startsWith("authenticate")) {
    const encoded = payload.slice("authenticate_".length);
    const email = parseEmail(encoded);
    if (!email) return ctx.reply("Invalid or missing email in link.");
    return authenticate(ctx, email);
  }

  return ctx.reply("Welcome to the NACOS DU Library Print Service Bot.");
});

authBot.command("authenticate", async (ctx) => {
  return authenticate(ctx, parseEmail(ctx.match));
});