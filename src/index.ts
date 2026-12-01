import { createChatServer } from "./server.ts";

const { server } = createChatServer();

server.listen(8080, (): void => {
  console.log("darbaar server running on ws://localhost:8080");
});
