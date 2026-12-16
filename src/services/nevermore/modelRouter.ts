import type {
    NevermoreGenerationRequest,
    NevermoreModelMatch,
    NevermoreModelRecord,
} from "@/types/nevermore";

/**
 * Rank catalog models for a request.
 *
 * This is intentionally a transparent first-pass router, not a claim that
 * metadata can guarantee image quality. Live provider availability is checked
 * separately by the provider adapter before submission.
 */
export function rankNevermoreModels(
    request: NevermoreGenerationRequest,
    models: NevermoreModelRecord[],
): NevermoreModelMatch[] {
    const wantedStyles = new Set((request.styleTags || []).map(normalize));
    const preferredProviders = new Set(request.preferredProviderIds || []);

    return models
        .map((model): NevermoreModelMatch | null => {
            if (!model.capability.tasks.includes(request.task)) return null;

            const reasons: string[] = [];
            const warnings: string[] = [];
            let score = 40;

            const matchingStyles = (model.capability.styles || [])
                .filter(style => wantedStyles.has(normalize(style)));

            // Use descriptive metadata as a weak relevance signal. This helps
            // distinguish models when no explicit style tag was requested,
            // without pretending that names or descriptions prove image quality.
            const promptTerms = getPromptTerms(request.prompt);
            const metadataText = [
                model.title,
                model.description || "",
                ...(model.tags || []),
                ...(model.capability.styles || []),
            ].join(" ").toLocaleLowerCase();
            const metadataTerms = new Set(getPromptTerms(metadataText));
            const matchingTerms = promptTerms.filter(term => metadataTerms.has(term));
            if (matchingTerms.length > 0) {
                score += Math.min(18, matchingTerms.length * 3);
                reasons.push(`Prompt relevance metadata: ${matchingTerms.join(", ")}`);
            }

            if (wantedStyles.size > 0) {
                if (matchingStyles.length > 0) {
                    score += Math.min(24, matchingStyles.length * 8);
                    reasons.push(`Matches requested style: ${matchingStyles.join(", ")}`);
                } else {
                    score -= 8;
                    warnings.push("No matching style metadata was found.");
                }
            } else {
                reasons.push("Supports the requested generation task.");
            }

            if (request.negativePrompt && model.capability.supportsNegativePrompt) {
                score += 4;
                reasons.push("Supports negative prompts.");
            }

            if (request.referenceResourceIds?.length && model.capability.supportsImageGuidance) {
                score += 8;
                reasons.push("Supports image guidance for reference-led work.");
            }

            if (request.task === "inpainting" && model.capability.supportsInpainting) {
                score += 10;
                reasons.push("Has explicit inpainting support.");
            }

            if (preferredProviders.size > 0) {
                const preferred = model.providerIds.some(id => preferredProviders.has(id));
                score += preferred ? 6 : -6;
                if (preferred) reasons.push("Matches a preferred provider.");
            }

            const quality = model.qualitySignals;
            if (quality?.evaluationScore !== undefined) {
                score += Math.max(-10, Math.min(15, quality.evaluationScore * 15));
                reasons.push("Includes an evaluation signal.");
            } else if (!quality?.sampleCount) {
                warnings.push("No measured quality history is available yet.");
            }

            if (quality?.sampleCount && quality.sampleCount < 10) {
                warnings.push("Quality evidence is based on a small sample.");
            }

            if (request.requireKnownLicense && model.provenance.licenseStatus !== "open") {
                return null;
            }
            if (model.provenance.licenseStatus === "unknown") {
                warnings.push("The model license is unknown; verify the upstream model terms before use or redistribution.");
                score -= 5;
            } else if (model.provenance.licenseStatus === "restricted") {
                warnings.push("The source records usage restrictions.");
                score -= 12;
            }

            return {
                model,
                score,
                reasons,
                warnings,
            };
        })
        .filter((match): match is NevermoreModelMatch => match !== null)
        .sort((a, b) => b.score - a.score || a.model.title.localeCompare(b.model.title));
}

function getPromptTerms(prompt: string): string[] {
    const stopWords = new Set([
        "about", "after", "also", "among", "beautiful", "being", "could",
        "from", "have", "into", "just", "more", "most", "over", "that",
        "their", "them", "there", "these", "they", "this", "very", "with",
        "without", "your",
    ]);
    return [...new Set(
        normalize(prompt)
            .split(/[^a-z0-9]+/)
            .filter(term => term.length >= 4 && !stopWords.has(term))
    )];
}

function normalize(value: string): string {
    return value.trim().toLocaleLowerCase();
}
