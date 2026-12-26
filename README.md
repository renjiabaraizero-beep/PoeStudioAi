# NEVERMORE

**NEVERMORE** is a browser-based image studio. The user-facing generation experience is intentionally simple: a prompt, an NSFW option, and the resulting image. Provider and compute complexity stays behind the scenes.

## Generation status

The current application code uses [Stable Horde](https://stablehorde.net/), a volunteer-compute network. Its availability, request eligibility, queue times, and output quality depend on the workers available for each request. A visible worker count does not guarantee that a worker can accept a particular job.

**Imagine is the first planned independent generation provider, but it is not yet an active production provider.** Its archived upstream project is being evaluated through a temporary Kaggle GPU experiment. That experiment must return and validate a real image before Imagine can be integrated into the application. A successful notebook start or server health check alone does not count as a pass.

The intended build order is:

1. Prove Imagine can generate and return a real image in the available zero-cost test environment.
2. Integrate and verify Imagine independently in NEVERMORE.
3. Bring Stable Horde back as a separately tested provider.
4. Combine their useful capabilities behind one provider-neutral NEVERMORE generation lifecycle.
5. Add RAVEN monitoring across provider availability, job progress, failures, image delivery, and measured outcomes.

## Zero-cost operating rule

NEVERMORE must not depend on paid APIs, tokens, credits, kudos, subscriptions, usage-based billing, or rented compute. A provider is eligible only when the requested generation can be completed under a genuinely zero-cost policy. Temporary free notebook quotas are suitable for bounded experiments, not a promise of permanent hosting.

There is currently no verified always-on, unlimited, zero-cost GPU host in the project plan. Do not represent a temporary Kaggle session as a permanent generation backend.

## Current interface

- Prompt input
- NSFW option
- Generated image output

Provider selection, model routing, dimensions, and compute details remain internal. The prompt must not be silently rewritten. NEVERMORE must not silently reduce requested image dimensions or use paid credits to bypass a provider's limits.

## Development

Install dependencies:

```sh
npm install
```

Start the local development server:

```sh
npm run dev
```

Create a production build:

```sh
npm run build
```

## Technology

- Vue 3
- Pinia
- Element Plus
- VueUse
- Vite
- TypeScript

## Credits and license

NEVERMORE retains the original attribution and license requirements of the underlying [Aqualxx Stable UI project](https://github.com/aqualxx/stable-ui) and the POE STUDIO AI work from which this branch developed. Preserve the upstream license when redistributing this fork.

The upstream [Imagine project](https://github.com/architector1324/imagine) is separately licensed under AGPL-3.0. Its source code must not be copied into NEVERMORE unless the project explicitly accepts the corresponding license obligations. The intended integration is a separately implemented adapter against a verified API contract.
