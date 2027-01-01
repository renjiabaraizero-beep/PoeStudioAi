/**
 * RAVEN visual-quality review contract and rubric.
 *
 * This defines what a vision-capable Raven observer must inspect. It does not
 * pretend that technical PNG validation is visual-quality assessment.
 */

export const RAVEN_IMAGE_QUALITY_RUBRIC = [
    {
        id: "anatomical-accuracy",
        label: "Anatomical accuracy",
        checks: [
            "Inspect hands, fingers, wrists, arms, shoulders, joints, legs, hips, and body proportions.",
            "Flag merged, missing, duplicated, twisted, disconnected, or physically implausible anatomy.",
            "Do not treat stylized proportions alone as an error unless they are inconsistent or malformed.",
        ],
    },
    {
        id: "object-interaction",
        label: "Object and clothing interaction",
        checks: [
            "Inspect contact between the subject and furniture, surfaces, clothing, accessories, and other objects.",
            "Flag body parts or objects that merge, intersect, float, pass through one another, or have implausible contact.",
            "Check straps, seams, garment boundaries, and accessories for coherent placement.",
        ],
    },
    {
        id: "prompt-adherence",
        label: "Prompt adherence",
        checks: [
            "Compare the image against the exact original user request and its explicit constraints.",
            "Identify omitted requirements, unwanted additions, and changes outside the requested scope.",
            "Never reward an image for adding unrequested props, styling, poses, expressions, lighting, or scene details.",
        ],
    },
    {
        id: "visual-coherence",
        label: "Visual coherence",
        checks: [
            "Inspect whether the subject, pose, perspective, and scene remain internally consistent.",
            "Flag contour blending, broken geometry, inconsistent perspective, and confusing overlaps.",
        ],
    },
    {
        id: "technical-integrity",
        label: "Technical integrity",
        checks: [
            "Verify that the returned file decodes, has the requested dimensions, and has a supported image format.",
            "Keep technical validity separate from visual quality. A valid PNG is not automatically a good image.",
        ],
    },
] as const;

export type RavenQualityCategory = typeof RAVEN_IMAGE_QUALITY_RUBRIC[number]["id"];
export type RavenQualitySeverity = "critical" | "major" | "minor" | "uncertain";

export interface RavenQualityFinding {
    category: RavenQualityCategory;
    severity: RavenQualitySeverity;
    description: string;
    /** Coordinates are normalized 0..1 and optional. */
    region?: { x: number; y: number; width: number; height: number };
    confidence: number;
}

export interface RavenImageQualityAssessment {
    status: "reviewed" | "needs-human-review" | "not-assessed";
    /** Original request remains the source of truth for adherence checks. */
    originalRequest: string;
    findings: RavenQualityFinding[];
    /** A dimension is not scored when the observer cannot assess it reliably. */
    scores: Partial<Record<RavenQualityCategory, number>>;
    summary: string;
    observerModel?: string;
    reviewedAt: number;
}

export interface RavenImageQualityObserver {
    assess(input: {
        originalRequest: string;
        image: Blob;
        expectedWidth: number;
        expectedHeight: number;
    }): Promise<RavenImageQualityAssessment>;
}

export function validateRavenQualityAssessment(
    value: RavenImageQualityAssessment,
    originalRequest: string
): RavenImageQualityAssessment {
    if (!value || typeof value !== "object") {
        throw new Error("RAVEN returned no image-quality assessment.");
    }
    if (value.originalRequest !== originalRequest) {
        throw new Error("RAVEN quality review was not tied to the original request.");
    }
    if (!["reviewed", "needs-human-review", "not-assessed"].includes(value.status)) {
        throw new Error("RAVEN returned an invalid quality-review status.");
    }
    if (!Array.isArray(value.findings) || typeof value.summary !== "string" ||
        !value.scores || typeof value.scores !== "object" || Array.isArray(value.scores) ||
        !Number.isFinite(value.reviewedAt)) {
        throw new Error("RAVEN returned an invalid quality-review report.");
    }
    for (const finding of value.findings) {
        if (!finding || typeof finding !== "object" ||
            !RAVEN_IMAGE_QUALITY_RUBRIC.some(item => item.id === finding.category)) {
            throw new Error("RAVEN returned an unknown quality category.");
        }
        if (!["critical", "major", "minor", "uncertain"].includes(finding.severity)) {
            throw new Error("RAVEN returned an invalid finding severity.");
        }
        if (typeof finding.description !== "string" || !finding.description.trim() || !Number.isFinite(finding.confidence) ||
            finding.confidence < 0 || finding.confidence > 1) {
            throw new Error("RAVEN returned an invalid quality finding.");
        }
    }
    for (const [category, score] of Object.entries(value.scores)) {
        if (!RAVEN_IMAGE_QUALITY_RUBRIC.some(item => item.id === category) ||
            !Number.isFinite(score) || score < 0 || score > 1) {
            throw new Error("RAVEN returned an invalid quality score.");
        }
    }
    return value;
}
