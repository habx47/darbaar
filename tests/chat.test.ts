import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createChatServer } from "../src/server";
import WebSocket, { RawData } from "ws";
import { AddressInfo } from "net";

describe("chat server", () => {
  const { server, wss, clients } = createChatServer();
  let serverUrl: string;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, (): void => {
        const address = server.address() as AddressInfo;
        serverUrl = `ws://localhost:${address.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    for (const client of clients) {
      client.terminate();
    }

    await new Promise<void>((resolve) => {
      wss.close(() => {
        server.close(() => resolve());
      });
    });
  });

  it("rejects non-ws request", async () => {
    const httpUrl = serverUrl.replace(/^ws/, "http");
    const res = await fetch(httpUrl);

    expect(res.status).toBe(426);
    expect(res.headers.get("upgrade")).toBe("websocket");
    expect(res.headers.get("connection")?.toLowerCase()).toBe("upgrade");
  });

  it("broadcasts a text message from one client to all the connected clients", async () => {
    const clientA = new WebSocket(serverUrl);
    const clientB = new WebSocket(serverUrl);

    await Promise.all([
      new Promise<void>((resolve) => {
        clientA.once("open", resolve);
      }),
      new Promise<void>((resolve) => {
        clientB.once("open", resolve);
      }),
    ]);

    expect(clients.size).toBe(2);

    const message = (client: WebSocket): Promise<string> => {
      return new Promise<string>((resolve) => {
        client.once("message", (data: RawData): void => {
          resolve(data.toString("utf-8"));
        });
      });
    };

    const receivedByA = message(clientA);
    const receivedByB = message(clientB);

    clientA.send("Hello from Client A!");

    const [messageToA, messageToB] = await Promise.all([
      receivedByA,
      receivedByB,
    ]);

    expect(messageToA).toBe("Hello from Client A!");
    expect(messageToB).toBe("Hello from Client A!");

    await Promise.all([
      new Promise<void>((resolve) => {
        if (clientA.readyState === WebSocket.CLOSED) {
          return resolve();
        }
        clientA.once("close", () => resolve());
        clientA.close();
      }),
      new Promise<void>((resolve) => {
        if (clientB.readyState === WebSocket.CLOSED) {
          return resolve();
        }
        clientB.once("close", () => resolve());
        clientB.close();
      }),
    ]);
  });

  it("rejects the binary message with close code 1003", async () => {
    const client = new WebSocket(serverUrl);
    await new Promise<void>((resolve) => {
      client.once("open", resolve);
    });

    const receivedCode = new Promise<number>((resolve) => {
      client.once("close", (code) => {
        resolve(code);
      });
    });

    client.send(Buffer.from([1]), { binary: true });

    const code: number = await receivedCode;
    expect(code).toBe(1003);
  });
});
