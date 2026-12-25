import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ApiError, refuseCrossSite } from "@/lib/api";
import { createMcpServer } from "@/lib/mcp";

/** Stateless: every request gets its own server, so restarts never break a client. */
export async function POST(req: Request) {
  try {
    refuseCrossSite(req);
  } catch (e) {
    return Response.json({ error: (e as ApiError).message }, { status: 403 });
  }
  const proto = req.headers.get("x-forwarded-proto") ?? "http";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const server = createMcpServer(`${proto}://${host}`);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
