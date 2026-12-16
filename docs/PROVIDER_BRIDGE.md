# NEVERMORE Provider Bridge

## Purpose

NEVERMORE is the provider coordinator. It owns the prompt experience, provider selection, job lifecycle, image validation, and delivery. Providers supply inference only. RAVEN observes the full lifecycle and helps identify what succeeds or fails.

The design must support more than one generation backend without exposing backend-specific controls in the studio UI.

## What to keep

### Stable Horde

Keep the parts that already solve real distributed-generation problems:

- Live model and worker discovery.
- Model/task capability filtering.
- Worker-aware routing and queue estimates.
- Asynchronous job submission and status polling.
- Per-request worker/model diagnostics where the API exposes them.
- Result retrieval and explicit failure reporting.

Horde remains an optional volunteer-compute provider. Worker counts and queue estimates are transient availability signals, not image-quality scores. A model with workers listed can still have zero workers eligible for a particular request.

### Imagine

Use the useful architectural ideas, not a direct code merge:

- A small, consistent HTTP generation interface.
- A single request shape for text-to-image and image-to-image.
- Base64 or streamed image output, so the client can validate and display returned bytes directly.
- Clear progress, cancellation, and error states.
- Reproducible generation metadata such as model and seed.

Imagine is a server, not a compute network. It needs a machine, model files, memory, and CPU/GPU time. It cannot provide free hosted inference by itself.

The upstream Imagine repository is AGPL-3.0 licensed. NEVERMORE is MIT-licensed. Do not copy or merge Imagine source code into NEVERMORE unless the project explicitly accepts the AGPL obligations. Reimplementing a compatible adapter from documented behavior is the safer initial route. Review the exact license and API before any code reuse.

## Shared provider contract

Each provider adapter should implement the same lifecycle:

1. checkAvailability: report reachable/unreachable, supported tasks, and any known cost or capacity restriction.
2. getCapabilities: report supported tasks, image-to-image/inpainting support, NSFW handling, dimension limits, and model availability.
3. submit: submit exactly once and return a provider job ID. Do not blindly retry generation POSTs because that can create duplicate jobs.
4. getStatus: normalize queued, processing, completed, failed, and cancelled states, plus queue/progress details when available.
5. getResult: return image bytes or a validated data URL, plus model, seed, and provider metadata.
6. cancel: cancel when the provider supports it; otherwise mark the client request cancelled without pretending the remote job stopped.

The coordinator should own retries, timeouts, fallback decisions, and final image validation. Adapters should only translate provider-specific API behavior into the shared contract.

## Routing and fallback

- Filter providers by task compatibility, NSFW capability, image dimensions, model availability, and cost policy before routing.
- Prefer providers that are reachable and can accept the exact request.
- Treat Horde worker counts as volatile hints. Confirm request-specific eligibility after submission.
- Use Imagine only when a real, reachable Imagine server has been configured and the user has an available machine to run it. Never route to a placeholder URL.
- Fall back only to another provider that can satisfy the same request. Do not silently drop image guidance, NSFW intent, or other material prompt requirements to force compatibility.
- If no eligible provider exists, stop promptly with a truthful explanation. Do not loop through unavailable providers indefinitely.

## RAVEN observation record

For every attempt, record a normalized event with:

- Request ID and attempt number.
- Provider and model IDs.
- Task type and requested dimensions.
- NSFW flag and whether the provider supports the request.
- Submission, first-progress, completion, and delivery timestamps.
- Queue/worker diagnostics supplied by the provider.
- Outcome: completed, failed, timed out, cancelled, or delivery failure.
- Error category and provider message.
- Whether image bytes were received, decoded, and displayed.
- User rating or optional quality assessment, when available.

Keep this history local by default. Do not send prompts, images, or personal data to a third party just to provide monitoring. RAVEN should be able to diagnose from operational metadata first.

## Quality learning

Start with evidence that is cheap and trustworthy:

- Successful delivery rate by provider/model.
- Failure and timeout rates.
- Median queue and generation times.
- User ratings and explicit artifact reports.
- Prompt adherence feedback when the user supplies it.

Do not label a model "best quality" from worker count, popularity, model name, or a handful of samples. Automated visual inspection is a later capability and must use a genuinely available, zero-cost evaluator or a user-provided evaluation path. It must not add hidden paid inference.

RAVEN may recommend routing changes based on observed outcomes. Automatic changes must preserve the user's prompt and request requirements, and must never hide failures.

## Absolute operating rules

- No paid APIs, tokens, credits, Neurons, subscriptions, usage-based billing, or rented compute.
- A provider is not considered free merely because it has a trial or temporary allowance.
- No local GPU is assumed.
- Storage is not compute.
- Never claim unlimited or reliable generation when the provider cannot guarantee capacity.
- Keep the studio simple: prompt, NSFW control, and the result. Provider complexity stays behind the scenes.
- The user's prompt remains authoritative. RAVEN may diagnose and suggest, but must not silently rewrite the user's intent.

## Implementation order

1. Finish and verify the minimal NEVERMORE prompt/NSFW interface.
2. Normalize the current Horde job lifecycle behind the shared provider contract without changing working request behavior.
3. Add local RAVEN event recording for submission, progress, result retrieval, and failures.
4. Add a protocol-compatible Imagine adapter that is disabled until a real server endpoint is configured and verified.
5. Add outcome summaries and model/provider performance history.
6. Add optional image-quality inspection only after a genuinely free evaluator is identified and measured.

The first milestone is observability and reliable delivery, not pretending that a second adapter creates more compute.
