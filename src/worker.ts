interface Env {
    ASSETS: { fetch(request: Request): Promise<Response> };
    IMAGINE_GATEWAY_URL?: string;
    IMAGINE_GATEWAY_TOKEN?: string;
}

/**
 * Same-origin gateway for the temporary Colab Imagine runtime.
 * The Colab tunnel URL and bearer token stay in Worker secrets, never in the
 * browser bundle. The tunnel itself is session-scoped and must be refreshed
 * when Colab disconnects.
 */
export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        const url = new URL(request.url);
        const gatewayPrefix = url.pathname.startsWith("/api/imagine/")
            ? "/api/imagine"
            : url.pathname === "/api/raven/review" || url.pathname === "/api/raven/interpret"
                ? "/api/raven"
                : null;
        if (gatewayPrefix) {
            if (request.method !== "GET" && request.method !== "POST") {
                return new Response("Method not allowed", { status: 405 });
            }
            if (!env.IMAGINE_GATEWAY_URL || !env.IMAGINE_GATEWAY_TOKEN) {
                return Response.json(
                    { error: "The temporary Imagine GPU runtime is not connected." },
                    { status: 503 }
                );
            }

            const route = url.pathname.slice(gatewayPrefix.length);
            const upstreamRoute = gatewayPrefix === "/api/raven"
                ? (route === "/interpret" ? "/interpret" : "/review")
                : route;
            const target = `${env.IMAGINE_GATEWAY_URL.replace(/\/$/, "")}${upstreamRoute}`;
            const headers = new Headers(request.headers);
            headers.delete("host");
            headers.set("Authorization", `Bearer ${env.IMAGINE_GATEWAY_TOKEN}`);

            try {
                const body = request.method === "GET" ? undefined : await request.arrayBuffer();
                if (body) headers.set("Content-Length", String(body.byteLength));
                const upstream = await fetch(target, {
                    method: request.method,
                    headers,
                    body,
                    redirect: "error",
                });
                const responseHeaders = new Headers(upstream.headers);
                responseHeaders.delete("access-control-allow-origin");
                responseHeaders.set("Cache-Control", "no-store");
                return new Response(upstream.body, {
                    status: upstream.status,
                    statusText: upstream.statusText,
                    headers: responseHeaders,
                });
            } catch {
                return Response.json(
                    { error: "The Colab Imagine tunnel is unreachable. Restart the Colab gateway and update its Worker settings." },
                    { status: 502 }
                );
            }
        }

        return env.ASSETS.fetch(request);
    },
};
