/**
 * Script-only helper. A brand-new Neon host can take a while to appear in a
 * machine's DNS cache; when the system resolver can't find it, fall back to
 * public DNS (1.1.1.1) for the Neon HTTP driver. The app itself never uses this.
 */
import dns from "node:dns";
import https from "node:https";
import { neonConfig } from "@neondatabase/serverless";

const resolver = new dns.promises.Resolver();
resolver.setServers(["1.1.1.1", "8.8.8.8"]);

const lookup: typeof dns.lookup = ((hostname: string, options: unknown, callback: unknown) => {
  const cb = (typeof options === "function" ? options : callback) as (
    err: NodeJS.ErrnoException | null,
    address: string | dns.LookupAddress[],
    family?: number,
  ) => void;
  const wantAll = typeof options === "object" && options !== null && (options as dns.LookupOptions).all;
  dns.lookup(hostname, { family: 4 }, (err, address) => {
    if (!err) return wantAll ? cb(null, [{ address, family: 4 }]) : cb(null, address, 4);
    resolver
      .resolve4(hostname)
      .then(([ip]) => (wantAll ? cb(null, [{ address: ip, family: 4 }]) : cb(null, ip, 4)))
      .catch((e) => cb(e, ""));
  });
}) as typeof dns.lookup;

function fetchWithFallbackDns(input: string | URL, init: RequestInit = {}): Promise<Response> {
  const url = new URL(String(input));
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: init.method ?? "GET",
        headers: Object.fromEntries(new Headers(init.headers).entries()),
        lookup,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () =>
          resolve(
            new Response(Buffer.concat(chunks), {
              status: res.statusCode ?? 500,
              headers: res.headers as Record<string, string>,
            }),
          ),
        );
      },
    );
    req.on("error", reject);
    if (init.body) req.write(init.body as string);
    req.end();
  });
}

neonConfig.fetchFunction = fetchWithFallbackDns;
