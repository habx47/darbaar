import http, { IncomingMessage, ServerResponse } from "node:http";
import type { RawData } from "ws";
import { WebSocketServer, WebSocket } from "ws";

export function createChatServer() {
  const server = http.createServer(
    (_req: IncomingMessage, res: ServerResponse): void => {
      res
        .writeHead(426, {
          "content-type": "text/plain",
        })
        .end("Upgrade Required: Connect using a WebSocket client.");
    },
  );

  const wss = new WebSocketServer({ server: server });
  const clients = new Set<WebSocket>();

  wss.on("connection", (ws: WebSocket): void => {
    clients.add(ws);

    ws.on("message", (data: RawData, isBinary: boolean): void => {
      if (isBinary) {
        ws.close(1003, "Unsupported Data: Text messages only");
        return;
      }

      const message = data.toString("utf-8");

      for (const client of clients) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      }
    });

    ws.on("close", (): void => {
      clients.delete(ws);
    });
  });

  return { server, wss, clients };
}
