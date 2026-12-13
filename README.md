# POE STUDIO AI

**POE STUDIO AI** is a browser-based image studio for creating, transforming, and organizing images.

This project is based on the open-source Stable UI interface originally created by Aqualxx. Its current generation connection uses [Stable Horde](https://stablehorde.net/), a crowdsourced network of volunteer Stable Diffusion workers. This lets people generate images without running a local GPU.

## Current features

- Text-to-image generation
- Image-to-image workflows and inpainting
- Configurable generation settings, including resolution, batch size, and NSFW setting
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

POE STUDIO AI is based on the original [Aqualxx Stable UI project](https://github.com/aqualxx/stable-ui). Retain the original project's license and attribution when redistributing this fork.

Image generation is currently provided through Stable Horde and depends on its volunteer worker network and service availability.
