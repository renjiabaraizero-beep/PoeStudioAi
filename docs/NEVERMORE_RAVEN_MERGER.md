# NEVERMORE unified hybrid merger

## Goal

Build one functioning NEVERMORE generator by integrating Imagine, Stable Horde,
and RAVEN into a single coordinated program. This is not a provider switcher
and not two applications joined by a bridge.

The user interacts with one studio and submits one generation request. The
internal pipeline coordinates all required stages and returns one result.

## Unified responsibilities

### RAVEN: comprehension and observation

- Maintain conversational context for follow-up instructions and corrections.
- Identify requested operation, scope, required details, exclusions, and
  preservation constraints.
- Retain the exact original request.
- Never invent details or silently rewrite the user's intent.
- Preserve the NSFW setting unchanged.
- Observe each generation stage using operational metadata.
- Ask one concise clarification when essential information is missing.

### RAVEN: visual quality review

- Separate technical image validation from visual-quality assessment.
- Review anatomical accuracy, including hands, fingers, limbs, joints, and proportions.
- Review object and clothing interaction, including furniture contact, garment boundaries, straps, accessories, and geometry intersections.
- Review prompt adherence against the exact original request, including omissions, unwanted additions, and scope violations.
- Review visual coherence, including contours, perspective, pose, and overlaps.
- Record concrete findings with severity and confidence; request human review when uncertain.
- Never claim visual assessment is active until a local vision-capable observer is connected and tested.

### NEVERMORE: one generation program

- Own one job lifecycle from interpretation through final delivery.
- Plan and coordinate Imagine and Stable Horde processing stages internally.
- Use Imagine for initial synthesis.
- Integrate supported Stable Horde distributed processing into the same job,
  including image-guided refinement when appropriate.
- Pass actual image data between stages; do not assume the two systems share
  latent state or identical model capabilities.
- Own cancellation, retries, timeouts, image validation, and delivery.
- Keep provider selection and stage orchestration out of the user interface.
- Never claim a hybrid pass completed if one of its required stages failed or
  was skipped.

## Non-negotiable behavior

- One application, one generation pipeline, one Generate action, one result.
- Imagine and Stable Horde are integrated stages, not separate modes.
- Do not add details, styling, props, poses, expressions, lighting, or other
  content the user did not request.
- For a scoped edit, change only the requested part and preserve everything
  else.
- Carry explicit exclusions and preservation requirements through every stage.
- Pass the NSFW setting through unchanged.
- No paid APIs, token services, subscriptions, rented compute, or hidden billing.
- Check free runtime and worker availability honestly; neither Colab GPU
  assignment nor Horde volunteer capacity is guaranteed.
- Keep the studio interface prompt-first, with the NSFW control and result.

## Current repository findings

- `src/views/GenerateView.vue` calls `useGeneratorStore()`.
- `src/stores/generator.ts` still contains the Stable Horde submit/status/cancel
  lifecycle.
- The Colab Imagine notebook is on branch
  `nevermore/kaggle-imagine-proof`. It runs Imagine on localhost in a temporary
  Colab session and validates returned PNGs. It does not itself expose a
  secured endpoint to the web application.
- The Imagine GPU proof is user-reported as successful, including 768x512 and
  768x768 output and a separate NSFW test.
- The current web application and Colab Imagine runtime have not yet been
  connected into one end-to-end hybrid job.
- `src/services/raven/contracts.ts` defines a strict structured interpretation
  contract. The Colab Qwen worker now exposes `/interpret`, the authenticated
  gateway and Cloudflare Worker route it at `/api/raven/interpret`, and the
  hybrid engine validates the result before starting Imagine. The interpreter
  must preserve the exact original prompt and only return source-quoted
  constraints. Static checks passed; live inference remains untested.

## Visual-quality implementation status

The review rubric and typed observer contracts are implemented in
`src/services/raven/quality.ts`. The Colab runtime notebook loads the local
Apache-2.0 `Qwen/Qwen3.5-2B` vision-language model after Imagine's generation
tests and exposes a token-protected `/review` route through the temporary
gateway. The Cloudflare Worker maps `/api/raven/review` to that route. The
hybrid engine submits the final validated image and exact original prompt for
review, then the Generate view displays the returned findings.

The model uses a capped GPU allocation when sufficient free VRAM exists and
otherwise falls back to CPU. This avoids deliberately taking over Imagine's
GPU memory, though CPU review may be slow. The actual model load and end-to-end
review remain unverified until run in a live Colab session. If Raven is
unavailable, generation still completes and the review is explicitly marked
`not-assessed`. Raven currently reports defects; it does not automatically
rewrite prompts or edit images.

## Integration sequence

1. Connect the free Colab Imagine runtime to NEVERMORE through a secured,
   temporary backend connection. Do not expose Imagine's unauthenticated
   localhost API directly.
2. Refactor the current Horde generation lifecycle into a processing stage
   owned by the same NEVERMORE job coordinator.
3. Implement the shared job pipeline and supported image hand-off between
   Imagine and Horde.
4. Connect RAVEN interpretation before planning and observation across all
   stages. The pre-generation interpretation endpoint is now wired; verify it
   with live prompt-fidelity and clarification tests.
5. Add explicit free-capacity checks, cancellation, timeout handling, image
   validation, and truthful partial-failure reporting.
6. Test prompt fidelity, scoped edits, exclusions, follow-up corrections,
   NSFW pass-through, PNG decoding, dimensions, and complete hybrid execution.
7. Deploy only after the end-to-end hybrid test passes.

## Branch status

The merger branch currently contains the initial RAVEN contracts and merger
notes. The unified Imagine/Horde runtime, live RAVEN interpreter, and secured
Colab connection are still to be implemented. Production has not been changed.
