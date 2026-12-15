/**
 * Shared contracts for NEVERMORE's internet-connected art intelligence layer.
 * Keep provider and catalog metadata separate from the Stable Horde API types.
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

/** Provider-neutral boundary. A provider adapter translates this into its own API. */
export interface NevermoreGenerationProvider {
    id: string;
    displayName: string;
    capabilities: NevermoreTask[];
    availability(): Promise<{ available: boolean; detail?: string }>;
}
