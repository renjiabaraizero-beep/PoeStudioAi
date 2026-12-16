# NEVERMORE Engine

NEVERMORE is the art-intelligence layer behind the NEVERMORE image studio. Stable Horde is the first generation provider. The routing layer is kept provider-neutral so compatible providers can be added later without rewriting the user interface.

## Goals

- Discover public model metadata, style references, and learning resources through documented sources.
- Preserve source URLs, attribution, license, and usage constraints for indexed resources.
- Match a user's intent to compatible generation models and model-specific settings.
- Use references as guidance for composition, lighting, palette, material, and technique without silently copying or redistributing reference assets.
- Inspect generated outputs and report quality signals honestly.
- Keep generation usable when discovery sources or providers are unavailable.

## Current implementation

- The generator reads the active Stable Horde model list and the public model reference metadata already used by the application.
- NEVERMORE normalizes active models into provider-neutral catalog records.
- The router filters by generation task and ranks candidates using explicit style matches, weak prompt-to-metadata relevance, reference-image intent, and optional quality signals.
- Active worker count is only a tie-breaker for capacity. It is never presented as image quality.
- The model selector displays the top recommendation and the reasons and warnings behind it.
- Model licensing and measured image-quality data are marked unknown when no trustworthy evidence is available.
- Stable Horde remains responsible for queueing and inference. NEVERMORE does not create compute capacity or remove volunteer-worker wait times.

## Architecture

1. **Discovery connectors** collect metadata from documented public APIs and permitted feeds. They do not scrape sites that prohibit it or bypass authentication, robots rules, or access controls.
2. **Resource catalog** normalizes models, styles, reference assets, and documentation into common records with provenance and license fields.
3. **Visual intelligence** can extract descriptive attributes from user-selected or appropriately licensed references. This is not yet implemented; current routing only knows whether a reference image is attached.
4. **Model router** filters by task compatibility, active capacity, available quality evidence, license status, and user constraints.
5. **Generation adapters** submit jobs to Stable Horde first while keeping provider contracts independent.
6. **Quality inspector** checks technical completeness and, when a suitable evaluator is available, image-level issues. It must not claim an image was repaired unless a refinement job actually ran.

## Implementation phases

- **Phase 0: foundation (complete)**: provider-neutral contracts, provenance requirements, and routing boundaries.
- **Phase 1: catalog integration (initial implementation complete)**: normalize the live Horde model list and its descriptive reference metadata. Multi-source discovery, caching, and license verification remain future work.
- **Phase 2: model intelligence (initial implementation complete)**: task-aware ranking, prompt/style metadata relevance, reference intent, and transparent explanations. Measured quality history is not yet available.
- **Phase 3: prompt and reference intelligence (partial)**: reference presence is passed into routing. Image analysis and structured prompt planning remain future work.
- **Phase 4: quality and refinement (not implemented)**: add measurable output checks and optional second-pass workflows.
- **Phase 5: additional inference providers (not implemented)**: add only providers with clear terms, reliable APIs, and a sustainable free or low-cost path.

## Constraints

- No local GPU is assumed.
- Do not introduce a credit wallet or hide provider costs.
- Never promise unlimited free generation: inference requires compute, even when a provider currently offers volunteer capacity.
- Keep Stable Horde generation POSTs non-retriable unless the API provides an idempotency mechanism.
- Keep provider keys and privileged discovery credentials out of browser code.
- Treat third-party catalog metadata and reference descriptions as untrusted input.
- Respect copyright, licenses, attribution, privacy, and source access rules.

## Current limitations

- Model descriptions and style tags are relevance hints, not proof of image quality.
- The public model reference does not establish the license for every model.
- No end-to-end generation test has been run from this branch in a live browser session.
- Stable Horde queue times and worker availability remain external dependencies.
- The 576×576 default is chosen to fit the current anonymous Stable Horde resolution limit. Larger dimensions or sampler workloads may require an upfront kudos balance; the client preflight mirrors the 576-pixel per-side and 50 first-order-equivalent-step limits.

## Success criteria

1. Existing Stable Horde generation continues to work.
2. Every indexed resource records its source and rights status.
3. Model routing explains why a model was selected and why alternatives were excluded.
4. Catalog or discovery failure never blocks ordinary generation.
5. No provider is described as free unless its current terms and limits support that claim.
