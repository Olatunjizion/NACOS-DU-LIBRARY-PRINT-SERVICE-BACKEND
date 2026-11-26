import { serve } from "inngest/bun";
import { inngest, functions } from ".";
import Elysia from "elysia";

const handler = serve({ client: inngest, functions });

const inngestRoute = new Elysia().all("/inngest", ({ request }) =>
  handler(request)
);

export default inngestRoute