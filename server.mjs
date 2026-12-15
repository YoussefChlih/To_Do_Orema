import * as http from "node:http";
http.setGlobalProxyFromEnv?.();
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4174, strictPort: false },
});
await server.listen();
server.printUrls();
