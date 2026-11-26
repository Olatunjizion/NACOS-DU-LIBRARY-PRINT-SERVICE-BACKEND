import { Elysia } from "elysia";
import api from "./api";
import env from "./config/env";
import cors from "@elysiajs/cors";
import openapi, { fromTypes } from "@elysia/openapi";

const app = new Elysia()
  //Plugins
  .use(openapi({
    references: fromTypes(),
    documentation: {
      info: {
        title: "NACOS DU Library Print Service Server Documentation",
        version: '1'
      },
      tags: [
        { name: 'Health' },
        { name: 'Authentication' },
        { name: 'Print Service' },
        { name: 'Webhooks' },
      ]
    }
  }))
  .use(cors({ 
    credentials: true,
    origin: ['http://localhost:5173' , 'https://nacos-du-print-service.vercel.app' , 'https://lps.nacosdominionuniversity.site']
  }))

  //Lifecycle
  .onRequest(({ request }) => {
    const url = new URL(request.url);
    console.log(`[REQ:${request.method}] ${url.pathname}`);
  })
  .onAfterResponse(({ request, set }) => {
    const url = new URL(request.url);
    console.log(`[RES:${request.method}] ${url.pathname} - Status: ${set.status}`);
  })

  //API Routes
  .get('/' , () => "NACOS DU Library Print Service")
  .use(api)

  //Listen
  .listen(3000)

if (env.NODE_ENV == 'development') {
  console.log(
    `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
  );
}

export type App = typeof app

const dump = (label: string, e: any) => {
  console.error(label, {
    name: e?.name,
    message: e?.message,
    specifier: e?.specifier, // the module that couldn't be resolved
    referrer: e?.referrer,   // the file that imported it
    position: e?.position,
    stack: e?.stack,
  });
};

process.on("uncaughtException", (e) => dump("uncaughtException", e));
process.on("unhandledRejection", (e) => dump("unhandledRejection", e));

export default app
