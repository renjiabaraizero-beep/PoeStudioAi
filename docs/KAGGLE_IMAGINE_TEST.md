# Kaggle Imagine GPU experiment

This experiment is a **temporary proof of capability**, not a production deployment.

## Why Kaggle

Kaggle currently documents free GPU access with a weekly GPU quota of around 30 hours, sometimes higher depending on demand and available resources. GPU availability is limited and can involve a queue. Its notebook documentation lists a 12-hour execution limit for CPU/GPU sessions and approximately 20 GB of auto-saved working disk. Actual accelerator options and quotas are shown in the user's Kaggle account and can change.

Official references:
- [Kaggle Notebooks documentation](https://www.kaggle.com/docs/notebooks)
- [Kaggle efficient GPU usage and quota guidance](https://www.kaggle.com/docs/efficient-gpu-usage)

Do not enable paid add-ons or attach a billable Google Cloud project. Stop the GPU session when the test is complete.

## Notebook

Open `experiments/kaggle_imagine_gpu_test.ipynb` in Kaggle using the notebook import/upload flow. In Notebook Settings / Session options, turn **Internet** on and select an available **free GPU** accelerator, then run the notebook from the top. Kaggle says GPU availability can be queued. If the GPU option is missing, Kaggle may require phone verification for accelerator access.

The notebook:
1. Verifies that CUDA is available and reports the actual GPU.
2. Creates its temporary workspace and clones the archived Imagine repository without modifying it.
3. Installs a Python 3.13-compatible Diffusers/Transformers stack using a prebuilt Tokenizers wheel, lets pip resolve a compatible Hugging Face Hub version, and checks that Kaggle's CUDA-enabled PyTorch remains intact.
4. Downloads the 2.13 GB DreamShaper 8 LCM checkpoint from Hugging Face.
5. Starts Imagine on localhost only.
6. Calls Imagine's HTTP `/generate` endpoint.
7. Validates the PNG signature, decodes and displays the returned image at 768×512, then attempts 768×768; checks the actual file and pixel dimensions.
8. Records elapsed time, observed GPU memory use, image dimensions, and output paths.
9. Stops the temporary server.

Download the PNG files and `nevermore-imagine-kaggle-results.json` from the Kaggle notebook output before ending the session.

## Important technical findings

- Do **not** run Imagine's upstream `build.sh` for this test. It explicitly installs CPU-only PyTorch, which would defeat the Kaggle GPU.
- The notebook checks out Imagine commit `2ea19a004404637c41f87e9ce1104c57f8c75a50` from its archived upstream repository, then runs its Python source directly against Kaggle's existing CUDA PyTorch. It also patches the upstream CLI's eager `ollama` import into a lazy import inside the optional prompt-enhancement command. The image server does not use Ollama, so this avoids adding an unnecessary Ollama package or requiring an Ollama daemon for image generation; prompt enhancement remains an optional feature that needs Ollama separately. It verifies the commit before applying any temporary patch. It creates the workspace and clones Imagine before installing the model. Imagine forces Hugging Face offline mode when its server module loads, so the notebook downloads the model's small configuration files before starting the server. It installs OmegaConf for single-file checkpoint conversion and verifies the PyTorch version and CUDA availability after dependency installation. It then applies temporary, local-only compatibility patches: pass that cached config directory explicitly to `from_single_file`, skip loading unused safety-checker weights (the upstream server disables the checker immediately after loading anyway), register Diffusers' LCM scheduler and load the selected checkpoint's own scheduler configuration because upstream Imagine does not list LCM, correct an upstream txt2img call that passes img2img-only arguments to the text-to-image pipeline, and provide a valid callback step count when streaming is disabled. These patches do not alter the upstream repository or NEVERMORE production code.
- Imagine loads the model pipeline from the checkpoint on each generation request. This may add significant startup time.
- The upstream server disables its Diffusers safety checker and its HTTP server has no authentication. The notebook binds it to `127.0.0.1` only. Do not expose this server publicly.
- The test checkpoint is [Lykon/dreamshaper-8-lcm](https://huggingface.co/Lykon/dreamshaper-8-lcm), licensed CreativeML OpenRAIL-M. Review the model card and license before use.
- Imagine is archived and licensed AGPL-3.0. The notebook clones upstream source and applies only documented, temporary Kaggle compatibility patches. It does not copy Imagine source into NEVERMORE.
- A successful notebook run proves only that the engine can generate under that temporary Kaggle session. It does not make Kaggle a permanent or always-on NEVERMORE backend.

## Pass criteria

A notebook setup, package install, or server startup is **not** a pass. The test passes only if Imagine returns a decodable PNG through its HTTP API and the notebook verifies its actual pixel dimensions. The 768×768 attempt is recorded separately so a memory failure there does not erase a successful 768×512 result.


### Python 3.13 dependency note

The dependency cell pins Diffusers 0.30.3, Transformers 4.49.0, `huggingface_hub` 0.26.5, Tokenizers 0.21.0, and Accelerate 0.34.2. Transformers 4.49.0 uses the Hub 0.26.x line; Kaggle's preinstalled Gradio and LiteLLM packages can print dependency-conflict warnings because they request a newer Hub version, but the Imagine localhost server does not import those packages. The notebook checks the installed package metadata and detects when the running Kaggle kernel still has an older Hub module loaded in memory. If so, restart the Kaggle session and rerun from the top. `--only-binary=tokenizers` prevents pip from attempting a local Rust build. The cell verifies that Kaggle's CUDA-enabled PyTorch version remains unchanged.

## Ordered model bake-off

A separate notebook, `experiments/kaggle_model_bakeoff.ipynb`, tests the requested models in this order before any NEVERMORE architecture change:

1. Qwen-Image-2.1: text-to-image plus an instruction-following edit.
2. Chroma1-HD: independent text-to-image.
3. FLUX.2 Klein 4B: text-to-image plus an edit.
4. FLUX.1 Schnell: text-to-image.

The bake-off records model load time, generation time, total time, observed peak GPU memory, CUDA peak allocated/reserved memory, output file size, and actual decoded image dimensions. It uses a shared prompt, seed, and 768×768 target for comparable baseline outputs. Each pipeline is unloaded before the next model. A failed run is recorded rather than counted as a pass. Visual quality is assessed from the resulting PNGs, not inferred from speed or vendor claims.

### Licensing checkpoint

- Qwen-Image-2.1 is marked `qwen-research` and the model card identifies the Qwen Research License Agreement. Treat this as **not cleared for public deployment** until the actual agreement is reviewed for the intended use and distribution.
- Chroma1-HD is listed under Apache 2.0 by its model publisher.
- FLUX.2 Klein 4B is listed under Apache 2.0 by Black Forest Labs.
- FLUX.1 Schnell is listed under Apache 2.0 by Black Forest Labs.

These are model-weight license labels, not a complete legal review of training data, dependencies, output rights, or service obligations. Review the actual license texts and any separate component licenses before public deployment.

Official model references:
- Qwen-Image-2.1: https://huggingface.co/Qwen/Qwen-Image-2.1
- Chroma1-HD: https://huggingface.co/lodestones/Chroma1-HD
- FLUX.2 Klein 4B: https://huggingface.co/black-forest-labs/FLUX.2-klein-4B
- FLUX.1 Schnell: https://huggingface.co/black-forest-labs/FLUX.1-schnell

### Raven evaluation principle

Do not hardwire NEVERMORE to one generator. Keep model selection provider-neutral. Raven should retain per-model measurements and failure reasons, then score models against the current task (quality, instruction adherence, latency, memory, dimensions, availability, and license eligibility). Licensing is a hard eligibility gate, not a performance score. Raven may recommend or route to the best eligible model, but must not rewrite the user's prompt silently.
