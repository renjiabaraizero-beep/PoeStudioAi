# NEVERMORE unified hybrid generation engine

## Product definition

NEVERMORE is one image-generation program. Imagine and Stable Horde are not
user-selectable modes, separate applications, or interchangeable fallback
buttons. Their capabilities are coordinated inside one NEVERMORE generation
pipeline. RAVEN is part of that same pipeline.

The interface remains one prompt, one NSFW control, one Generate action, and
one result.

## Unified execution pipeline

1. **RAVEN request understanding**
   - Retain the exact original request and conversation context.
   - Identify required details, exclusions, preservation rules, and edit scope.
   - Never silently embellish or rewrite the user's intent.
   - Pass the NSFW choice through unchanged.

2. **NEVERMORE job planning**
   - Turn the validated interpretation into one internal generation job.
   - Decide which processing stages are required for that job.
   - Keep provider details hidden from the user.
   - Do not create duplicate jobs when retrying a submission.

3. **Imagine synthesis stage**
   - Use the Imagine/Diffusers runtime for the initial image synthesis.
   - Validate the returned image bytes, format, and actual dimensions.
   - The current proof uses a free Colab GPU session. It is temporary and is
     not a permanent server.

4. **Stable Horde distributed processing stage**
   - Integrate Horde's distributed model/worker capabilities into the same job.
   - Where the selected task supports it, Horde can process the Imagine result
     as an image-guided refinement or other explicitly planned stage.
   - Horde is not merely a second generator selected instead of Imagine.
   - Do not submit a stage that requires paid compute, paid APIs, or a paid
     service. Check actual free availability and applicable kudos requirements
     before submission. Never imply that volunteer capacity is guaranteed.

5. **RAVEN observation and result validation**
   - Record operational outcomes, timings, dimensions, and failure categories.
   - Check technical image validity and compare the result against the
     structured request where a suitable evaluator is available.
   - Do not claim visual repair or instruction adherence without evidence.
   - Keep prompts and image data out of telemetry by default.

6. **One delivery**
   - NEVERMORE owns progress, cancellation, retries, stage coordination,
     validation, and final image delivery.
   - The user receives one coherent result from one generation request.

## Important implementation constraints

- Imagine and Horde have different inference APIs and do not share latent state.
  A combined workflow must pass supported image data between stages, not
  pretend their internal model states are interchangeable.
- A Horde image-to-image/refinement stage must use a real supported API
  capability and must preserve the user's requested change scope.
- If a stage is unavailable, NEVERMORE must report that honestly and follow
  its documented degraded-mode policy. It must not present a single-engine
  result as a completed hybrid pass.
- No paid APIs, token services, subscriptions, rented compute, or hidden
  billing. Free GPU assignment and free Horde worker capacity are not
  guaranteed.
- Keep provider keys and privileged credentials out of browser code.
- Respect Imagine's AGPL-3.0 license, model licenses, attribution, and all
  upstream terms before redistribution or public deployment.
- Keep the interface simple. No advanced settings are to be reintroduced.

## Current verified state

- The user reported successful Imagine generation tests on a free Colab T4,
  including valid 768x512 and 768x768 PNG outputs; a 1024x1024 attempt was also
  recorded in the test workflow.
- The Colab notebook starts Imagine on localhost only. It does not expose a
  secured endpoint to the deployed studio.
- The current `GenerateView.vue` still calls `useGeneratorStore()`.
  That store's generation lifecycle still submits and polls Stable Horde jobs.
- Therefore the Imagine GPU proof and the current web application's Horde
  generation path are not yet one integrated runtime.
- RAVEN now has a pre-generation interpreter endpoint in the Colab worker and
  a same-origin Worker route. It extracts intent, scope, and source-quoted
  constraints while requiring `imagePrompt` to remain byte-for-byte identical
  to the original request. The engine validates this result before Imagine.
  Static CI validation has passed for the notebook and embedded worker source;
  live model inference and end-to-end runtime behavior remain pending.
- No end-to-end hybrid generation test has been run from this branch.

## Build sequence

1. Establish a secured, temporary connection from the free Colab Imagine
   runtime to the NEVERMORE backend without making the unauthenticated
   localhost Imagine API public.
2. Extract the current Horde request lifecycle into an internal processing
   stage without changing the user-facing workflow.
3. Add one job coordinator that sequences Imagine synthesis and supported
   Horde image-guided processing as parts of one job.
4. Connect RAVEN interpretation before job planning and RAVEN observation
   across every stage.
5. Validate the image hand-off, NSFW propagation, dimensions, cancellation,
   timeouts, free-capacity checks, and honest degraded-mode reporting.
6. Run an end-to-end browser test before considering production deployment.

## Temporary Colab connection setup

The branch includes `src/worker.ts`, which proxies same-origin
`/api/imagine/generate` requests to a token-protected Colab gateway. The
browser never receives the gateway token.

1. Open `experiments/colab_nevermore_hybrid_runtime.ipynb` in Google Colab.
2. Run the notebook through the Imagine server startup and successful GPU
   health check.
3. Run the final two gateway/tunnel cells. They print a temporary tunnel URL
   and a random bearer token.
4. In the Cloudflare Worker settings for `poestudioai`, set
   `IMAGINE_GATEWAY_URL` to the printed tunnel URL and create the
   `IMAGINE_GATEWAY_TOKEN` secret using the printed token.
5. Deploy the Worker configuration from this branch. The Generate page then
   calls the same-origin Worker route; it does not connect directly to Colab.
6. Keep the Colab session running during generation. When it expires, rerun
   the gateway/tunnel cells and update both Worker values.

The free Quick Tunnel URL and token are temporary. Do not commit the token or
paste it into frontend code. The Worker returns a clear unavailable response
when its runtime secrets are absent.

## Current implementation boundary

The Generate page now calls the three-stage hybrid engine. The first successful
CI build covers the TypeScript type-check and Vite build. The complete live
Colab → Worker → Imagine → Horde → Imagine run has not yet been performed.
RAVEN's pre-generation interpreter is now wired into the engine. Runtime inference and end-to-end prompt-fidelity tests remain outstanding. The NSFW
choice is forwarded to Horde and included in Imagine requests; the pinned
Imagine server currently ignores that field and has its safety checker disabled,
so end-to-end SFW enforcement still needs a dedicated local safety stage before
this control can be represented as fully enforced.
