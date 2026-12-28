# NEVERMORE + RAVEN merger

## Goal

Combine RAVEN's conversational understanding with NEVERMORE's image-generation
workflow. The user interacts with one studio. RAVEN interprets the request;
NEVERMORE executes it and owns the generation lifecycle.

## Non-negotiable behavior

- Preserve the exact original user request.
- Do not add details, styling, props, poses, expressions, lighting, or other
  content that the user did not request.
- For a scoped edit, change only the requested part and preserve everything else.
- Carry explicit exclusions and preservation requirements into the final prompt.
- Pass the NSFW setting through unchanged. Never infer or silently change it.
- Ask one concise clarification when an essential detail is ambiguous.
- Never let an interpreter's confidence score override explicit instructions.
- Keep the studio interface prompt-first, with the NSFW control and result.

## Responsibilities

### RAVEN: comprehension and observation

- Maintain conversational context for follow-up instructions and corrections.
- Identify the requested operation and its scope.
- Extract required details, exclusions, and preservation constraints.
- Produce a structured interpretation while retaining the verbatim request.
- Ask for clarification rather than inventing missing details.
- Observe generation outcomes using operational metadata. Prompt and image
  content stay out of telemetry by default.

### NEVERMORE: execution

- Validate RAVEN's structured interpretation.
- Preserve the user's original request and NSFW setting.
- Select an eligible provider and submit the generation exactly once.
- Own status, cancellation, retries, result validation, and image delivery.
- Report failures honestly and return user corrections to RAVEN as context.

## Shared boundary

The first code slice is `src/services/raven/contracts.ts`. It defines the
structured interpretation, conversation context, interpreter interface, event
record, and validation that prevents RAVEN from changing the original request
or NSFW setting.

This contract is not itself a natural-language model. A real interpreter
implementation must be connected before the comprehension feature is live.

## Integration sequence

1. Add and validate the RAVEN interpretation contract.
2. Implement a genuinely available zero-cost interpreter. Do not introduce a
   paid API, token service, subscription, or rented compute.
3. Connect the Generate workflow so interpretation happens before generation.
4. Preserve follow-up context and corrections across turns.
5. Add local operational event recording and connect the RAVEN status indicator
   to actual service health.
6. Route image generation through the shared NEVERMORE provider contract.
7. Test ordinary requests, scoped edits, exclusions, follow-up corrections,
   ambiguity, NSFW pass-through, and output adherence.

## Current integration status

- NEVERMORE generation UI and NSFW test: user-reported passed.
- Colab T4 image generation: user-reported passed.
- Current production generator store: still directly coupled to Stable Horde.
- Colab notebook: tested local Imagine API only; it does not yet expose a
  secured public endpoint for the Cloudflare-hosted studio.
- RAVEN interpreter: contract added; model/runtime integration remains pending.
- The RAVEN bridge indicator must not display connected until a real health
  check succeeds.
