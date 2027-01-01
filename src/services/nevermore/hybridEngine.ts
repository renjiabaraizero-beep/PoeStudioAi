import { validateRavenQualityAssessment, type RavenImageQualityAssessment } from "@/services/raven/quality";
import { validateRavenInterpretation, type RavenConversationTurn, type RavenInterpretation } from "@/services/raven/contracts";
import type { GenerationInputStable, RequestAsync, RequestStatusCheck, RequestStatusStable } from "@/types/stable_horde";

export interface HybridGenerationRequest {
    prompt: string;
    nsfw: boolean;
    width: number;
    height: number;
    imagineModel: string;
    imagineBaseUrl: string;
    hordeBaseUrl?: string;
    hordeApiKey?: string;
    negativePrompt?: string;
    imagineSteps?: number;
    imagineGuidance?: number;
    imagineSampler?: string;
    imagineSeed?: string;
    hordeModel?: string;
    hordeDenoisingStrength: number;
    conversation?: RavenConversationTurn[];
    previousImage?: Blob;
    signal?: AbortSignal;
    onStage?: (stage: HybridStage, detail?: string) => void;
}

export type HybridStage =
    | "raven-understanding"
    | "imagine-synthesis"
    | "image-handoff"
    | "horde-refinement"
    | "imagine-finishing"
    | "validation"
    | "raven-review"
    | "complete";

export interface HybridGenerationResult {
    image: Blob;
    mimeType: string;
    width: number;
    height: number;
    imagineModel: string;
    hordeModel: string;
    hordeRequestId: string;
    stages: HybridStage[];
    qualityAssessment: RavenImageQualityAssessment;
    interpretation: RavenInterpretation;
}

interface ImagineResponse {
    status?: string;
    img?: string;
    seed?: string | number;
    error?: string;
}

const DEFAULT_HORDE_URL = "https://stablehorde.net";

function abortIfRequested(signal?: AbortSignal): void {
    if (signal?.aborted) throw new DOMException("Generation cancelled.", "AbortError");
}

function cleanBase64(value: string): string {
    return value.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
}

async function blobToBase64(blob: Blob): Promise<string> {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
    const binary = atob(cleanBase64(value));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return bytes;
}

async function imageToWebp(
    image: Blob,
    signal?: AbortSignal,
    targetWidth?: number,
    targetHeight?: number
): Promise<string> {
    abortIfRequested(signal);
    const bitmap = await createImageBitmap(image);
    try {
        const canvas = document.createElement("canvas");
        canvas.width = targetWidth || bitmap.width;
        canvas.height = targetHeight || bitmap.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare the Imagine image for the Horde refinement stage.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const webp = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
                blob => blob ? resolve(blob) : reject(new Error("Could not encode the Imagine image as WebP.")),
                "image/webp",
                0.96
            );
        });
        abortIfRequested(signal);
        return blobToBase64(webp);
    } finally {
        bitmap.close();
    }
}

async function readImagineImage(
    response: Response,
    expectedWidth: number,
    expectedHeight: number
): Promise<Blob> {
    if (!response.ok) throw new Error(`Imagine returned HTTP ${response.status}: ${(await response.text()).slice(0, 1200)}`);
    const body = await response.json() as ImagineResponse;
    if (body.status !== "final" || !body.img) {
        throw new Error(body.error || "Imagine did not return a completed image.");
    }
    const bytes = decodeBase64(body.img);
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    if (!signature.every((value, index) => bytes[index] === value)) {
        throw new Error("Imagine returned data that is not a valid PNG.");
    }
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/png" });
    const bitmap = await createImageBitmap(blob);
    try {
        if (bitmap.width !== expectedWidth || bitmap.height !== expectedHeight) {
            throw new Error(`Imagine returned ${bitmap.width}×${bitmap.height}; expected ${expectedWidth}×${expectedHeight}.`);
        }
    } finally {
        bitmap.close();
    }
    return blob;
}

function getHordeStageDimensions(width: number, height: number): { width: number; height: number } {
    const scale = Math.min(1, 576 / Math.max(width, height));
    return {
        width: Math.max(64, Math.floor((width * scale) / 8) * 8),
        height: Math.max(64, Math.floor((height * scale) / 8) * 8),
    };
}

async function submitHordeRefinement(
    request: HybridGenerationRequest,
    sourceImage: string,
    width: number,
    height: number
): Promise<string> {
    const baseUrl = (request.hordeBaseUrl || DEFAULT_HORDE_URL).replace(/\/$/, "");
    const payload: GenerationInputStable = {
        prompt: request.prompt,
        nsfw: request.nsfw,
        censor_nsfw: !request.nsfw,
        source_image: sourceImage,
        source_processing: "img2img",
        models: request.hordeModel ? [request.hordeModel] : undefined,
        params: {
            n: 1,
            width,
            height,
            steps: 12,
            cfg_scale: 6.5,
            sampler_name: "k_euler",
            denoising_strength: request.hordeDenoisingStrength,
            karras: true,
        },
    };

    const response = await fetch(`${baseUrl}/api/v2/generate/async`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            apikey: request.hordeApiKey || "0000000000",
            "Client-Agent": "NEVERMORE:1.0",
        },
        body: JSON.stringify(payload),
        signal: request.signal,
    });
    if (!response.ok) {
        throw new Error(`Stable Horde rejected the refinement stage (HTTP ${response.status}): ${(await response.text()).slice(0, 1200)}`);
    }
    const submitted = await response.json() as RequestAsync;
    if (!submitted.id) throw new Error(submitted.message || "Stable Horde did not return a refinement job ID.");
    return submitted.id;
}

function waitForPoll(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException("Generation cancelled.", "AbortError"));
            return;
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            reject(new DOMException("Generation cancelled.", "AbortError"));
        };
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}

async function waitForHordeRefinement(
    request: HybridGenerationRequest,
    requestId: string
): Promise<{ image: Blob; model: string }> {
    const baseUrl = (request.hordeBaseUrl || DEFAULT_HORDE_URL).replace(/\/$/, "");
    const headers = { apikey: request.hordeApiKey || "0000000000", "Client-Agent": "NEVERMORE:1.0" };
    const deadline = Date.now() + 30 * 60 * 1000;

    while (Date.now() < deadline) {
        abortIfRequested(request.signal);
        const checkResponse = await fetch(`${baseUrl}/api/v2/generate/check/${encodeURIComponent(requestId)}`, {
            headers,
            signal: request.signal,
        });
        if (!checkResponse.ok) throw new Error(`Stable Horde status check failed (HTTP ${checkResponse.status}).`);
        const check = await checkResponse.json() as RequestStatusCheck;
        request.onStage?.("horde-refinement", check.done ? "Retrieving refined image" : "Waiting for a free Horde worker");
        if (check.faulted) throw new Error("Stable Horde reported an internal generation fault.");
        if (check.is_possible === false) {
            const reason = typeof check.impossible_reason === "string"
                ? check.impossible_reason
                : "No currently available free worker can process this image-guided request.";
            throw new Error(`Stable Horde cannot complete the hybrid refinement: ${reason}`);
        }

        if (check.done) {
            const statusResponse = await fetch(`${baseUrl}/api/v2/generate/status/${encodeURIComponent(requestId)}`, {
                headers,
                signal: request.signal,
            });
            if (!statusResponse.ok) throw new Error(`Stable Horde result retrieval failed (HTTP ${statusResponse.status}).`);
            const status = await statusResponse.json() as RequestStatusStable;
            const result = status.generations?.find(generation => Boolean(generation.img));
            if (!result?.img) throw new Error("Stable Horde completed the request without returning an image.");
            const bytes = decodeBase64(result.img);
            const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/webp" });
            const bitmap = await createImageBitmap(blob);
            try {
                const expected = getHordeStageDimensions(request.width, request.height);
                if (bitmap.width !== expected.width || bitmap.height !== expected.height) {
                    throw new Error(`Stable Horde returned ${bitmap.width}×${bitmap.height}; expected ${expected.width}×${expected.height} for its free refinement stage.`);
                }
            } finally {
                bitmap.close();
            }
            return { image: blob, model: result.model || request.hordeModel || "Stable Horde worker model" };
        }
        await waitForPoll(
            Math.max(2000, Math.min((check.wait_time || 5) * 1000, 15000)),
            request.signal
        );
    }
    throw new Error("Stable Horde refinement timed out after 30 minutes.");
}

/**
 * Runs Imagine synthesis and Stable Horde image-guided refinement as two stages
 * of one NEVERMORE job. A result is returned only after both stages succeed.
 * There is deliberately no silent Imagine-only success path.
 */
export async function generateHybridImage(
    request: HybridGenerationRequest
): Promise<HybridGenerationResult> {
    if (!request.prompt.trim()) throw new Error("Enter a prompt before generating.");
    if (!request.imagineBaseUrl.trim()) throw new Error("The Imagine runtime endpoint is not connected.");
    if (!request.imagineModel.trim()) throw new Error("No Imagine model is configured.");
    if (!Number.isFinite(request.hordeDenoisingStrength) ||
        request.hordeDenoisingStrength < 0 || request.hordeDenoisingStrength > 1) {
        throw new Error("The Horde refinement strength must be between 0 and 1.");
    }

    const stages: HybridStage[] = [];
    const stage = (name: HybridStage, detail?: string) => {
        stages.push(name);
        request.onStage?.(name, detail);
    };

    abortIfRequested(request.signal);
    stage("raven-understanding", "Raven is identifying the requested operation, scope, exclusions, and preservation rules");
    const interpretationResponse = await fetch("/api/raven/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({
            originalRequest: request.prompt,
            nsfw: request.nsfw,
            conversation: request.conversation || [],
        }),
    });
    if (!interpretationResponse.ok) {
        throw new Error("Raven request understanding failed (HTTP " + interpretationResponse.status + "). Generation was stopped before Imagine.");
    }
    const interpretationPayload = await interpretationResponse.json() as RavenInterpretation;
    const interpretation = validateRavenInterpretation(interpretationPayload, request.prompt, request.nsfw);
    if (interpretation.needsClarification) {
        throw new Error(interpretation.clarificationQuestion || "Raven needs clarification before generation.");
    }
    if (interpretation.isFollowUp && !request.previousImage) {
        throw new Error("Raven identified this as an image follow-up, but the previous image is unavailable in this session. Start a new prompt with the full request.");
    }

    stage(
        "imagine-synthesis",
        interpretation.isFollowUp
            ? "Applying your follow-up edit to the previous image with Imagine"
            : "Creating the initial image with Imagine"
    );
    const imagineUrl = `${request.imagineBaseUrl.replace(/\/$/, "")}/generate`;
    const imagineResponse = await fetch(imagineUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({
            model: request.imagineModel,
            prompt: interpretation.imagePrompt,
            neg: request.negativePrompt || "",
            width: request.width,
            height: request.height,
            steps: request.imagineSteps ?? 8,
            guidance: request.imagineGuidance ?? 1.5,
            sampler: request.imagineSampler ?? "lcm",
            seed: request.imagineSeed || String(Math.floor(Math.random() * 0x7fffffff)),
            ...(interpretation.isFollowUp && request.previousImage
                ? { img: await blobToBase64(request.previousImage), strength: 0.35 }
                : {}),
            stream: null,
            nsfw: request.nsfw,
        }),
    });
    const initialImage = await readImagineImage(imagineResponse, request.width, request.height);

    const hordeDimensions = getHordeStageDimensions(request.width, request.height);
    stage("image-handoff", `Preparing the image for Horde at ${hordeDimensions.width}×${hordeDimensions.height}, then returning to Imagine at the requested size`);
    const sourceImage = await imageToWebp(
        initialImage,
        request.signal,
        hordeDimensions.width,
        hordeDimensions.height
    );
    const hordeRequestId = await submitHordeRefinement(
        request,
        sourceImage,
        hordeDimensions.width,
        hordeDimensions.height
    );

    stage("horde-refinement", "Stable Horde is refining the Imagine image");
    let refined: { image: Blob; model: string };
    try {
        refined = await waitForHordeRefinement(request, hordeRequestId);
    } catch (error) {
        if (request.signal?.aborted) {
            const baseUrl = (request.hordeBaseUrl || DEFAULT_HORDE_URL).replace(/\/$/, "");
            await fetch(`${baseUrl}/api/v2/generate/status/${encodeURIComponent(hordeRequestId)}`, {
                method: "DELETE",
                headers: { apikey: request.hordeApiKey || "0000000000", "Client-Agent": "NEVERMORE:1.0" },
            }).catch(() => undefined);
        }
        throw error;
    }

    stage("imagine-finishing", "Returning the refined image to Imagine for final requested-size output");
    const finalImagineResponse = await fetch(imagineUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({
            model: request.imagineModel,
            prompt: interpretation.imagePrompt,
            neg: request.negativePrompt || "",
            width: request.width,
            height: request.height,
            steps: request.imagineSteps ?? 8,
            guidance: request.imagineGuidance ?? 1.5,
            sampler: request.imagineSampler ?? "lcm",
            seed: String(Math.floor(Math.random() * 0x7fffffff)),
            img: await blobToBase64(refined.image),
            strength: 0.22,
            stream: null,
            nsfw: request.nsfw,
        }),
    });
    const finalImage = await readImagineImage(finalImagineResponse, request.width, request.height);

    stage("validation", "Validating the final hybrid image");
    let qualityAssessment: RavenImageQualityAssessment;
    stage("raven-review", "Raven is inspecting anatomy, object interaction, prompt adherence, and visual coherence");
    try {
        const reviewResponse = await fetch("/api/raven/review", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: request.signal,
            body: JSON.stringify({
                originalRequest: request.prompt,
                imageBase64: await blobToBase64(finalImage),
                expectedWidth: request.width,
                expectedHeight: request.height,
            }),
        });
        if (!reviewResponse.ok) {
            throw new Error("Raven review endpoint returned HTTP " + reviewResponse.status + ".");
        }
        const review = await reviewResponse.json() as RavenImageQualityAssessment;
        qualityAssessment = validateRavenQualityAssessment(review, request.prompt);
    } catch (error) {
        if (request.signal?.aborted) throw error;
        qualityAssessment = {
            status: "not-assessed",
            originalRequest: request.prompt,
            findings: [],
            scores: { "technical-integrity": 1 },
            summary: "Visual review unavailable: " + (error instanceof Error ? error.message : String(error)),
            reviewedAt: Date.now(),
        };
    }
    stage("complete", "Hybrid generation completed; Raven visual review status: " + qualityAssessment.status);
    return {
        image: finalImage,
        mimeType: finalImage.type || "image/png",
        width: request.width,
        height: request.height,
        imagineModel: request.imagineModel,
        hordeModel: refined.model,
        hordeRequestId,
        stages,
        qualityAssessment,
        interpretation,
    };
}
