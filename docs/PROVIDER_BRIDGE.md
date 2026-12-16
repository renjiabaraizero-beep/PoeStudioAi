# NEVERMORE Provider Bridge

## Purpose
NEVERMORE is the provider coordinator. It owns the prompt experience, provider selection, job lifecycle, image validation, and delivery. Providers supply inference only. RAVEN observes the full lifecycle and helps identify what succeeds or fails.

The design must support more than one generation backend without exposing backend-specific controls in the studio UI. The build order is deliberate: prove Imagine works first, bring Horde in second, then combine the strongest parts into a new NEVERMORE generation core. Do not make Horde the foundation that Imagine has to fit into.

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

Imagine is the first implementation target. Before Horde is reintroduced, establish a working, independently tested Imagine path from request to actual image display. Use its useful architectural ideas, not a direct code merge:

- A small, consistent HTTP generation interface.
- A single request shape for text-to-image and image-to-image.
- Base64 or streamed image output, so the client can validate and display returned bytes directly.
- Clear progress, cancellation, and error states.
- Reproducible generation metadata such as model and seed.

Imagine is a server, not a compute network. It needs a machine, model files, memory, and CPU/GPU time. It cannot provide free hosted inference by itself.

#### Zero-cost compute feasibility check

The first research pass found no verified always-on, unlimited, zero-cost GPU host suitable for production:

- Kaggle documents free notebook GPU access, but availability is queued/limited and GPU use is quota-bound (its current GPU guidance describes a weekly quota). Notebook sessions are temporary. This could be investigated as a one-off engineering test of Imagine, not treated as NEVERMORE's permanent backend.
- Google Colab's own FAQ says free GPU access is restricted, resources are not guaranteed or unlimited, and free runtimes run for at most 12 hours depending on availability and usage. It is not a dependable always-on API host.
- Hugging Face Spaces documents free CPU Basic hardware, but it is only 2 vCPU/16 GB RAM and sleeps when unused; GPU hardware is priced. Its free CPU tier is not yet demonstrated to run diffusion at a usable speed.

Do not build production routing around any of these notebook or sleeping free tiers. They may be useful for bounded experiments only, after confirming account access and current terms. A free compute quota is not an unlimited service, and a temporary notebook must never be represented as always available.


The upstream Imagine repository is AGPL-3.0 licensed. NEVERMORE is MIT-licensed. Do not copy or merge Imagine source code into NEVERMORE unless the project explicitly accepts the AGPL obligations. Reimplementing a compatible adapter from documented behavior is the safer initial route. Review the exact license and API before any code reuse.

## The new combined engine

The goal is not to keep two unrelated generators side by side forever. After each path works independently, combine their strengths into a new NEVERMORE execution core:

- Imagine contributes the simple, direct generation-server path and a clean image-return contract.
- Horde contributes distributed worker discovery, asynchronous scheduling, queue awareness, and the ability to submit work to volunteer machines.
- NEVERMORE contributes one prompt-first experience, request normalization, provider coordination, image validation, delivery, and consistent failure handling.
- RAVEN observes both paths using the same event format, compares real outcomes, and helps tune routing and reliability.

The unified core should present one job lifecycle regardless of where compute happens. It must retain the differences that matter internally, such as a local/server process versus a distributed Horde job, rather than flattening away useful diagnostics. The result should be a genuinely new engine architecture, not a thin wrapper that simply forwards requests to whichever service happens to answer.

## Shared provider contract

Each provider adapter should implement the same lifecycle:

1. checkAvailability: report reachable/unreachable, supported tasks, and any known cost or capacity restriction.
2. getCapabilities: report supported tasks, image-to-image/inpainting support, NSFW handling, dimension limits, and model availability.
3. submit: submit exactly once and return a provider job ID. Do not blindly retry generation POSTs because that can create duplicate jobs.
4. getStatus: normalize queued, processing, completed, failed, and cancelled states, plus queue/progress details when available.
5. getResult: return image bytes or a validated data URL, plus model, seed, and provider metadata.
6. cancel: cancel when the provider supports it; otherwise mark the client request cancelled without pretending the remote job stopped.

### Image dimensions

NEVERMORE must not impose a global 576×576 ceiling. That value was a workaround for the previous anonymous Horde request path, not a permanent product limit.

#### Current code audit (December 16, 2026)

The current generator store still sets its default request to 576×576. It also contains a separate anonymous-request guard: requests above 576 pixels on either side, or above 50 first-order-equivalent steps, are allowed only when the user's Horde kudos balance covers the calculated cost. The user has explicitly prohibited paid credits, tokens, or buying kudos, so NEVERMORE must never use that path as a workaround.

The generated Horde API types advertise width and height from 64 to 3072 pixels. That schema maximum is not a promise that an anonymous request is eligible: the actual request can still be rejected by Horde's kudos/work-budget rules or by the available worker pool. The current app's `maxDimensions` value is also an input-validation ceiling (1024 by default, 3072 when the legacy larger-values preference is enabled), not proof of free provider capacity.

Therefore, simply changing the default from 576 to 768 would make the present anonymous Horde path fail more often, not remove the real constraint. Keep the current safe default while Imagine is being made independently operational. Once a verified no-cost provider can accept larger jobs, move dimension selection into the provider-aware coordinator and remove the legacy 576 anonymous-Horde bypass as a global product restriction. Do not ask the user to buy kudos, enable a paid allowance, or switch to a metered service.

- Do not add a manual image-size selector to the simplified studio UI. The user wants prompt-first generation with provider complexity kept behind the scenes.
- Each provider must report its supported width, height, aspect ratios, and any total-pixel or sampler-work constraints through its capabilities.
- NEVERMORE should choose dimensions automatically from the requested composition and the selected provider's actual capabilities. Preserve portrait, landscape, and square intent where supported.
- The coordinator must validate the final request against the chosen provider before submission. It must not silently clamp dimensions to 576×576 or distort the requested aspect ratio.
- If a provider cannot satisfy the chosen dimensions within the zero-cost policy, mark that provider ineligible and try another verified provider only when one exists. Do not spend kudos, credits, tokens, or paid compute to bypass a provider limit.
- Record requested and accepted dimensions in RAVEN's event history so failures and quality can be compared accurately.

The coordinator should own retries, timeouts, fallback decisions, and final image validation. Adapters should only translate provider-specific API behavior into the shared contract.

## Routing and fallback

- Filter providers by task compatibility, NSFW capability, image dimensions, model availability, and cost policy before routing.
- Prefer providers that are reachable and can accept the exact request.
- Treat Horde worker counts as volatile hints. Confirm request-specific eligibility after submission.
- During the first phase, route generation only through the verified Imagine path. Horde stays out of the active route until Imagine passes end-to-end tests.
- After the Imagine milestone, add Horde as a second execution path and test it independently before enabling cross-provider fallback.
- In the combined phase, select a provider based on verified availability and exact request compatibility. Never route to a placeholder Imagine URL or assume a Horde worker is eligible just because it appears online.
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
2. Make Imagine work independently first: inspect its setup, dependencies, model requirements, API, image output, error handling, and licensing; then run an end-to-end generation test that produces and displays a real image. Do not mark it complete based on a successful server start alone.
3. Record Imagine's actual compute requirements and test whether it can run in the genuinely available zero-cost environment. CPU compatibility is not proof of acceptable speed; measure it. Do not invent or assume a host machine.
4. Record requested and actual image dimensions in the provider tests. Verify larger portrait, landscape, and square outputs where the available provider and free compute can support them. A successful build is not proof that higher resolutions generate.
5. Add RAVEN's common event recording around the verified Imagine path so every request, progress state, output, and failure is observable.
6. Bring Horde back as a separate provider. Verify discovery, eligibility, submission, polling, cancellation, and image delivery independently.
7. Build the new combined NEVERMORE execution core around the shared provider contract. Unite Imagine's direct server path with Horde's distributed scheduling while preserving provider-specific diagnostics.
8. Enable cross-provider fallback only after both providers pass independent end-to-end tests and can honor the same request requirements.
9. Add outcome summaries and model/provider performance history. Consider automated image-quality inspection only when a genuinely free evaluator is identified and measured.

The first milestone is a real, displayed image from Imagine. The second is a verified Horde path. The third is the new combined engine, monitored by RAVEN. No stage is complete until its actual output is tested.
