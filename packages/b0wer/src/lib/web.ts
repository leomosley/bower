import server from "@b0wer/web/server";
import { assets } from "@b0wer/web/assets";

export function handleWebRequest(request: Request) {
  const path = new URL(request.url).pathname;
  const asset = assets.get(path);
  if (asset) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }
    const file = Bun.file(asset);
    return new Response(request.method === "HEAD" ? null : file, {
      headers: {
        "content-type": file.type,
        "content-length": String(file.size),
        "cache-control": path.startsWith("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      },
    });
  }
  return server.fetch(request);
}
