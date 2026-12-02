import { afterAll, beforeAll, describe } from "vitest";
import { createChatServer } from "../src/server";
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
});
