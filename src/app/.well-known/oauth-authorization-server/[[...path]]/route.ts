import { auth } from '~/lib/auth'

/** Tells MCP clients how to sign in. Better Auth builds the answer and 404s other paths. */
export const GET = (request: Request): Promise<Response> => auth.handler(request)
