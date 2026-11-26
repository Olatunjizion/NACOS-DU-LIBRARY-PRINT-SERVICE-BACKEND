import jwt from "jsonwebtoken"
import env from "../config/env"

export const buildVerificationUrl = (code: string, userId: string) => {
    const signedToken = jwt.sign({ code, userId }, env.JWT_SECRET, {
        expiresIn: "10min",
    })

    return `${env.FRONTEND_URL}/auth/verify/${signedToken}`
}