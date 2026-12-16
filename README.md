# NEVERMORE

**NEVERMORE** is a browser-based image studio for creating, transforming, and organizing images. Its art-intelligence layer ranks currently available Stable Horde models against the requested generation task and prompt metadata, then explains its recommendation.

Generation is provided through [Stable Horde](https://stablehorde.net/), a crowdsourced network of volunteer Stable Diffusion workers. Availability, queue times, and output quality depend on the active volunteer worker pool. NEVERMORE does not promise unlimited free generation or measured quality where no evaluation data exists.

## Current features

- Text-to-image generation
- Image-to-image workflows and inpainting
- NEVERMORE model recommendations based on task compatibility and live worker capacity
- Automatic selection of the best-ranked compatible model with online workers; manual model choices are respected
- No generation request is submitted when no compatible model has online workers
- Live model status is refreshed every 30 seconds; a queued request still depends on volunteer worker availability and can take time
- Explanations and warnings for model recommendations
- Simplified optional settings for negative prompts, seeds, model overrides, post-processing, and NSFW handling
- Conservative 576×576 default generation size with no size controls in the everyday interface
- Multiple Stable Diffusion models, depending on available workers
- Image gallery with favorites, downloads, sharing, and deletion
- Reuse generation settings and send gallery images back into image workflows
- Browser-local image storage
- Stable Horde worker, model, and user statistics
- Responsive layouts for desktop and mobile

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

Image generation currently uses Stable Horde. Model catalog metadata does not establish model licensing, and the router does not invent license or image-quality claims. Verify upstream model terms before use or redistribution.
