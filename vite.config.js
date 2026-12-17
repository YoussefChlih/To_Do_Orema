import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "NEXT_PUBLIC_SUPABASE_");
  const url = env.NEXT_PUBLIC_SUPABASE_URL,
    key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url?.startsWith("https://") || !key?.startsWith("sb_publishable_"))
    throw Error("Configuration Supabase manquante");
  return {
    // Keep the Supabase SDK in a stable browser-cached chunk across UI releases.
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
            ],
          },
        },
      },
    },
    plugins: [
      {
        name: "orema-local",
        transformIndexHtml() {
          return [
            {
              tag: "link",
              attrs: {
                rel: "preconnect",
                href: new URL(url).origin,
                crossorigin: "anonymous",
              },
              injectTo: "head-prepend",
            },
          ];
        },
        configureServer(server) {
          Object.assign(
            process.env,
            env,
            loadEnv(mode, process.cwd(), "GEMINI_"),
          );
          server.middlewares.use(async (req, res, next) => {
            if (req.url?.split("?")[0] === "/api/daily")
              return (await server.ssrLoadModule("/api/daily.js")).default(
                req,
                res,
              );
            if (!/^\/(auth|rest)\/v1\//.test(req.url)) return next();
            if (
              req.headers.origin &&
              req.headers.origin !== "http://" + req.headers.host
            ) {
              res.writeHead(403);
              return res.end();
            }
            try {
              const headers = {};
              for (const k of [
                "apikey",
                "authorization",
                "prefer",
                "content-type",
                "accept",
                "x-client-info",
                "x-supabase-api-version",
                "accept-profile",
                "content-profile",
                "range",
              ])
                if (req.headers[k]) headers[k] = req.headers[k];
              const chunks = [];
              for await (const part of req) chunks.push(part);
              const upstream = await fetch(url + req.url, {
                method: req.method,
                headers,
                body: chunks.length ? Buffer.concat(chunks) : undefined,
                redirect: "manual",
                signal: AbortSignal.timeout(20000),
              });
              res.statusCode = upstream.status;
              res.setHeader("cache-control", "no-store");
              for (const k of ["content-type", "content-range", "retry-after"])
                if (upstream.headers.has(k))
                  res.setHeader(k, upstream.headers.get(k));
              res.end(Buffer.from(await upstream.arrayBuffer()));
            } catch {
              res.writeHead(502, { "content-type": "application/json" });
              res.end('{"message":"Supabase inaccessible"}');
            }
          });
        },
      },
    ],
    define: {
      SUPABASE_URL: JSON.stringify(url),
      PUBLIC_KEY: JSON.stringify(key),
    },
  };
});
