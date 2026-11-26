import { Paystack } from "@paystack/paystack-sdk";
import Elysia from "elysia";
import { createHmac, timingSafeEqual } from "node:crypto";
import env from "../config/env";

const paystack = new Paystack(env.PAYSTACK_SECRET_KEY);

export const paystackPlugin = new Elysia({ name: "paystack-plugin" }).macro({
    paystack: {
        resolve() {
            return { paystack };
        },
    },

    verifyPaystackWebhook: {
        resolve({ headers, body, status }) {
            const signature = headers["x-paystack-signature"];

            // body must be the raw string (route uses parse: "text")
            if (typeof body !== "string" || !signature) {
                return status(401, "Missing signature");
            }

            const expected = createHmac("sha512", env.PAYSTACK_SECRET_KEY)
                .update(body)
                .digest("hex");

            const a = Buffer.from(expected);
            const b = Buffer.from(signature);

            // timingSafeEqual throws if lengths differ
            if (a.length !== b.length || !timingSafeEqual(a, b)) {
                return status(401, "Invalid signature");
            }

            try {
                const event = JSON.parse(body) as {
                    event: string;
                    data: {
                        id: string,
                        metadata: Record<string, any>
                    };
                };
                return { event };
            } catch {
                return status(400, "Invalid JSON");
            }
        },
    },
});