import Elysia from "elysia";
import jwt from "jsonwebtoken";
import env from "../config/env";
import db from "../db";
import { users } from "../db/schemas";

type SessionPayload = { userId: string };

type Roles = (typeof users.$inferSelect)['role']

export const authPlugin = new Elysia({ name: "auth-plugin" })
  .macro('auth', (access: true | Roles[]) => ({
    async resolve({ cookie, status }) {
      const token = cookie.auth.value;
      if (typeof token !== "string" || !token) {
        return status(401, "Unauthorized");
      }

      let payload: SessionPayload;
      try {
        payload = jwt.verify(token, env.JWT_SECRET) as unknown as SessionPayload;
      } catch {
        return status(401, "Invalid session");
      }

      const user = await db.query.users.findFirst({
        where: { id: payload.userId },
      });

      if (!user) return status(401, "Unauthorized");

      if (access !== true && !access.includes(user.role)) {
        return status(403, "You don't have access to this resource");
      }

      return { user };
    },
  }));