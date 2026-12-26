/**
 * Shared contracts for NEVERMORE's art-intelligence and generation layers.
 * Keep provider metadata separate from provider-specific API types.
 */

export type NevermoreResourceKind = "model" | "style" | "reference" | "documentation";
export type NevermoreLicenseStatus = "open" | "restricted" | "unknown" | "not-applicable";

export interface NevermoreProvenance {
    sourceName: string;
    sourceUrl: string;
    retrievedAt: string;
    attribution?: string;
    licenseName?: string;
    licenseUrl?: string;
    licenseStatus: NevermoreLicenseStatus;
    usageNotes?: string;
}

export interface NevermoreResource {
    id: string;
    kind: NevermoreResourceKind;
    title: string;
    description?: string;
    tags: string[];
    mediaType?: string;
    previewUrl?: string;
    resourceUrl: string;
    provenance: NevermoreProvenance;
}

export type NevermoreTask = "text-to-image" | "image-to-image" | "inpainting";

export interface NevermoreModelCapability {
    tasks: NevermoreTask[];
    styles?: string[];
    supportsNegativePrompt?: boolean;
    supportsImageGuidance?: boolean;
    supportsInpainting?: boolean;
}

export interface NevermoreModelRecord extends NevermoreResource {
    kind: "model";
    capability: NevermoreModelCapability;
    providerIds: string[];
    qualitySignals?: {
        sampleCount: number;
        userRating?: number;
        evaluationScore?: number;
        measuredAt?: string;
    };
}

export interface NevermoreGenerationRequest {
    prompt: string;
    negativePrompt?: string;
    task: NevermoreTask;
    styleTags?: string[];
    referenceResourceIds?: string[];
    preferredProviderIds?: string[];
    requireKnownLicense?: boolean;
}

export interface NevermoreModelMatch {
    model: NevermoreModelRecord;
    score: number;
    reasons: string[];
    warnings: string[];
}

/** A provider must prove it can satisfy the request without paid credits or metered usage. */
export type NevermoreCostPolicy = "zero-cost" | "metered" | "unknown";

export interface NevermoreProviderAvailability {
    available: boolean;
    costPolicy: NevermoreCostPolicy;
    detail?: string;
}

export interface NevermoreProviderCapabilities {
    tasks: NevermoreTask[];
    maxWidth?: number;
    maxHeight?: number;
    maxPixels?: number;
    supportsNegativePrompt: boolean;
    supportsNSFW: boolean;
    supportsImageGuidance: boolean;
    supportsCancellation: boolean;
}

/** Internal normalized request. The studio UI does not expose provider controls. */
export interface NevermoreProviderRequest {
    requestId: string;
    prompt: string;
    negativePrompt?: string;
    task: NevermoreTask;
    nsfw: boolean;
    width: number;
    height: number;
    modelId?: string;
    sourceImage?: string;
}

export interface NevermoreProviderSubmission {
    providerJobId: string;
    submittedAt: string;
}

export type NevermoreProviderJobState =
    | "queued"
    | "processing"
    | "completed"
    | "failed"
    | "cancelled";

export interface NevermoreProviderJobStatus {
    state: NevermoreProviderJobState;
    progress?: number;
    queuePosition?: number;
    etaSeconds?: number;
    error?: string;
}

export interface NevermoreProviderImage {
    /** A data URL containing the returned image bytes, not a remote URL. */
    dataUrl: string;
    mimeType: string;
    width: number;
    height: number;
    modelId?: string;
    seed?: string;
}

export interface NevermoreProviderResult {
    images: NevermoreProviderImage[];
    completedAt: string;
}

/**
 * Provider-neutral lifecycle. submit() is called once per attempt; retries and
 * fallback decisions belong to NEVERMORE's coordinator, not an adapter.
 */
export interface NevermoreGenerationProvider {
    id: string;
    displayName: string;
    availability(): Promise<NevermoreProviderAvailability>;
    getCapabilities(): Promise<NevermoreProviderCapabilities>;
    submit(request: NevermoreProviderRequest): Promise<NevermoreProviderSubmission>;
    getStatus(providerJobId: string): Promise<NevermoreProviderJobStatus>;
    getResult(providerJobId: string): Promise<NevermoreProviderResult>;
    cancel(providerJobId: string): Promise<boolean>;
}
