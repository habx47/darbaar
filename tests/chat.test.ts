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

    const receivedByB: Promise<string> = new Promise<string>(
      (resolve: (value: string) => void): void => {
        clientB.once("message", (data: RawData): void => {
          resolve(data.toString("utf-8"));
        });
      },
    );

    clientA.send("Salaam from Client A!");

    const message: string = await receivedByB;
    expect(message).toBe("Salaam from Client A!");

    clientA.close();
    clientB.close();
  });
});
