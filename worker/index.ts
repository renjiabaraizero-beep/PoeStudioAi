export interface Env {
  AI: {
    run(
      model: string,
      input: { prompt: string; steps: number }
    ): Promise<{ image?: string }>;
  };
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const MODEL = "@cf/black-forest-labs/flux-1-schnell";
const MAX_PROMPT_LENGTH = 2048;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/ai/generate") {
      if (request.method !== "POST") {
        return Response.json({ error: "Use POST for image generation." }, { status: 405 });
      }

      const origin = request.headers.get("Origin");
      if (origin && new URL(origin).host !== url.host) {
        return Response.json({ error: "Cross-origin generation requests are not allowed." }, { status: 403 });
      }

      try {
        const body = await request.json() as { prompt?: unknown; steps?: unknown };
        const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
        if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
          return Response.json(
            { error: `Prompt must contain 1 to ${MAX_PROMPT_LENGTH} characters.` },
            { status: 400 }
          );
        }

        const steps = typeof body.steps === "number"
          ? Math.max(1, Math.min(4, Math.floor(body.steps)))
          : 4;

        const result = await env.AI.run(MODEL, { prompt, steps });
        if (!result?.image) {
          return Response.json({ error: "Cloudflare AI returned no image data." }, { status: 502 });
        }

        return Response.json({
          image: result.image,
          mimeType: "image/jpeg",
          model: "Cloudflare FLUX.1 Schnell",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown Cloudflare AI error.";
        return Response.json({ error: message }, { status: 502 });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
