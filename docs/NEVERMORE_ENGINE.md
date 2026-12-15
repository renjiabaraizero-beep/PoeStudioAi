# NEVERMORE Engine

NEVERMORE is the art-intelligence layer planned for POE STUDIO AI. Stable Horde remains the first generation adapter, not the product's only source of creative intelligence.

## Goals

- Discover publicly accessible models, model metadata, style references, and learning resources across multiple sources.
- Preserve source URLs, attribution, license, and usage constraints for every indexed resource.
- Match a user's intent to compatible generation models and model-specific settings.
- Use references as guidance for composition, lighting, palette, material, and technique without copying protected works or impersonating living artists.
- Inspect generated outputs and report quality signals honestly.
- Keep the app usable when discovery sources or generation providers are unavailable.

## Architecture

1. **Discovery connectors** collect metadata from documented public APIs and permitted feeds. They do not scrape sites that prohibit it or bypass authentication, robots rules, or access controls.
2. **Resource catalog** normalizes models, styles, reference assets, and documentation into a common record with provenance and license fields.
3. **Visual intelligence** extracts descriptive attributes from user-selected or appropriately licensed references. Raw reference assets are not silently copied into prompts or redistributed.
4. **Model router** filters by task compatibility, active capacity, quality evidence, license, and user constraints. It never equates queue size with image quality.
5. **Generation adapters** submit jobs to Stable Horde first, while keeping provider contracts independent so other compatible backends can be added.
6. **Quality inspector** checks technical completeness and, when a suitable vision evaluator is available, image-level issues. It must not claim an image was repaired unless a refinement job actually ran.

## Initial implementation sequence

- **Phase 0: foundation**: define resource/provider contracts, provenance requirements, and routing boundaries. (This branch.)
- **Phase 1: discovery**: implement source connectors with caching, rate limits, attribution, and license metadata.
- **Phase 2: model intelligence**: rank currently available Horde models using task compatibility and observed quality data.
- **Phase 3: prompt and reference intelligence**: build structured prompt plans and optional reference analysis.
- **Phase 4: quality and refinement**: add measurable output checks and optional second-pass workflows.
- **Phase 5: additional inference providers**: add only providers with clear terms, reliable APIs, and a sustainable free/low-cost path.

## Constraints

- No local GPU is assumed.
- Do not introduce a credit wallet or hide provider costs.
- Never promise unlimited free generation: inference requires compute, even when a provider currently offers volunteer capacity.
- Keep Stable Horde generation POSTs non-retriable unless the API provides an idempotency mechanism.
- Keep provider keys and privileged discovery credentials out of browser code.
- Treat third-party catalog metadata and reference descriptions as untrusted input.
- Respect copyright, licenses, attribution, privacy, and source access rules.

## First success criteria

1. The existing Stable Horde generation flow continues to work unchanged.
2. Every discovered resource has a source and usage-rights status.
3. Model routing explains why a model was selected and why alternatives were excluded.
4. Discovery failure never blocks ordinary generation.
5. No provider is described as free unless its current terms and limits support that claim.
