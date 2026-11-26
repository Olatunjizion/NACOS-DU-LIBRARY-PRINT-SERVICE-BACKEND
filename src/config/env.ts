import z from "zod";
import { config } from "dotenv";

config({
    path: process.env.NODE_ENV == 'production' ? '.env' : '.env.development.local'
})

export default z.object({
    NODE_ENV: z.string(),

    TELEGRAM_BOT_TOKEN: z.string(),
    TELEGRAM_BOT_SECRET_TOKEN: z.string(),

    DATABASE_URL: z.string(),

    PUBLIC_URL: z.string(),

    JWT_SECRET: z.string(),

    FRONTEND_URL: z.string().optional(),

    AWS_ENDPOINT_URL_S3: z.string(),
    AWS_ACCESS_KEY_ID: z.string(),
    AWS_SECRET_ACCESS_KEY: z.string(),
    AWS_REGION: z.string(),

    PAYSTACK_SECRET_KEY: z.string(),

    LIBRARY_EMAIL: z.string().optional(),

    CRON_SECRET: z.string(),

    SENDBYTE_API_KEY: z.string()
}).parse(process.env)