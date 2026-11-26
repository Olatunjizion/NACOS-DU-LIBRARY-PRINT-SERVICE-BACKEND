import auth from "./auth/routes";
import webhooks from "./webhooks/routes";
import printService from "./print-service/routes";
import Elysia from "elysia";
import inngestRoute from "./inngest/routes";

export default new Elysia({
  prefix: '/api'
})

  //Health
  .get("/", () => "This is NACOS DU LSP", { tags: ['Health'] })
  .get('/health', () => 'OK', { tags: ['Health'] })

  //Routes
  .use(inngestRoute)
  .group('/v1', app => {
    return app.use(auth)
      .use(webhooks)
      .use(printService)
  })
