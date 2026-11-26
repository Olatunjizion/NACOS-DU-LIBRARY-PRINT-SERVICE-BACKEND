import Elysia, { status } from "elysia";
import { createSuccessResponse, generateCode } from "../utils";
import jwt from "jsonwebtoken";
import z from "zod";
import env from "../config/env";
import db from "../db";
import { authPlugin } from "./plugin";
import { users } from "../db/schemas";
import { compare, hash } from "bcrypt";
import { inngest } from "../inngest";
import { buildVerificationUrl } from "./utils";
import { eq } from "drizzle-orm";
import { sendVerificatiomEmail } from "../config/emails";

export default new Elysia({
    prefix: 'auth',
    tags: ['Authentication']
})
    .use(authPlugin)
    .post(
        '/signup',
        async ({ body , cookie }) => {
            const found = await db.query.users.findFirst({
                where: {
                    email: body.email
                }
            })

            if (found) return status(400, 'Email already in use')

            const hashedPassword = await hash(body.password, 10)

            const [newUser] = await db.insert(users).values({
                ...body,
                password: hashedPassword
            }).returning()

            await inngest.send({
                name: 'emails/verification',
                data: {
                    email: newUser.email,
                    firstName: newUser.firstName,
                    verifyUrl: buildVerificationUrl(generateCode(6), newUser.id)
                }
            }).catch(console.log)

            const session = jwt.sign({ userId: newUser.id }, env.JWT_SECRET, { expiresIn: '30d' })

            cookie.auth.set({
                value: session,
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                path: '/',
                maxAge: 30 * 24 * 60 * 60
            })

            const { password, ...user } = newUser

            return createSuccessResponse(user, "Account created successfully")
        },
        {
            body: z.object({
                firstName: z.string(),
                lastName: z.string(),
                email: z.email(),
                password: z.string().min(8)
            })
        }
    )
    .post(
        '/login',
        async ({ body, cookie }) => {
            const found = await db.query.users.findFirst({
                where: {
                    email: body.email
                }
            })

            if (!found) return status(400, 'Invalid email and password')

            const passwordIsCorrect = await compare(body.password, found.password)

            if (!passwordIsCorrect) return status(400, "Incorrect password")

            const { password, ...user } = found

            const session = jwt.sign({ userId: user.id }, env.JWT_SECRET, { expiresIn: '30d' })

            cookie.auth.set({
                value: session,
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                path: '/',
                maxAge: 30 * 24 * 60 * 60
            })

            return createSuccessResponse(user, "Account created successfully")
        },
        {
            body: z.object({
                email: z.email(),
                password: z.string().min(8)
            })
        }
    )
    // .get('/bot-link', () => {

    //     return createSuccessResponse(
    //         'https://t.me/nacos_du_lps_bot?start=authenticate',
    //         'Bot link retrieved successfully'
    //     )
    // })
    .get('/verify/:token', async ({ params: { token }, redirect, cookie }) => {

        try {
            const b = jwt.verify(token, env.JWT_SECRET) as { code: string, userId: string }

            const foundUser = await db.query.users.findFirst({
                where: {
                    id: b.userId
                },
            })

            if (!foundUser) return status(400, "User not found")


            const [updatedUser] = await db.update(users).set({
                emailVerified: true,
            }).where(eq(users.email, foundUser.email)).returning()

            if (!updatedUser) return status(400, "Couldn't verify email")

            const session = jwt.sign({ userId: foundUser.id }, env.JWT_SECRET, { expiresIn: '30d' })

            cookie.auth.set({
                value: session,
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                path: '/',
                maxAge: 30 * 24 * 60 * 60
            })

            const { password , ...user } = updatedUser

            return createSuccessResponse(
                user,
                "Verification successful"
            )
        } catch (e) {

            const error = e as Error

            return status(400, "Verification failed")
        }
    },
        {
            params: z.object({
                token: z.string().describe("JWT Token to be verified")
            })
        }
    ).get('/me',
        ({ user }) => {

            return createSuccessResponse(
                user,
                "User retrieved successfully"
            )
        },
        {
            auth: true
        }
    )
    .get(
        '/resend-verification-link',
        async ({ user }) => {
            
            await sendVerificatiomEmail(user , buildVerificationUrl(generateCode(6) , user.id))

            return createSuccessResponse({} , "Email Sent")
        },
        {
            auth: true
        }
    )
    .get(
        '/logout',
        ({ cookie }) => {

            cookie.auth.remove()

            return createSuccessResponse({}, "Logged Out successfully")
        }
    )