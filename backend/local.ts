import "dotenv/config";
import { createServer } from "node:http";
import { handler } from "./functions/api";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { validateEnvironment } from "./schemas/env";
const port = validateEnvironment().PORT;
createServer(async (req, res) => {
  let body = "";
  try {
    for await (const chunk of req) {
      body += chunk;
      if (Buffer.byteLength(body) > 16384) {
        res.writeHead(413).end();
        return;
      }
    }
    const result = await handler(
      {
        rawPath: (req.url ?? "/").split("?")[0],
        body: body || undefined,
        requestContext: { http: { method: req.method ?? "GET" } },
      } as APIGatewayProxyEventV2,
      "local",
    );
    res.writeHead(result.statusCode, result.headers).end(result.body);
  } catch {
    res.writeHead(500).end('{"error":"Internal service error"}');
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`AeroWindow API http://127.0.0.1:${port}/api/health`),
);
