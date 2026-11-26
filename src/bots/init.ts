import env from "../config/env"
import { authBot } from "./auth-bot"



const setWebhooks = async () => {

    const URL = env.PUBLIC_URL + '/api/v1/webhooks/auth-bot'

    await authBot.api.setWebhook(URL , {
        secret_token: env.TELEGRAM_BOT_SECRET_TOKEN
    })

    console.log(`Webhook for Auth Bot set to ${URL}`)
}

setWebhooks().catch(console.log)