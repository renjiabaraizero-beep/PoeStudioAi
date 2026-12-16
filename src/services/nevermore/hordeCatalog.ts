import type {
    NevermoreModelRecord,
    NevermoreTask,
} from "@/types/nevermore";

export interface HordeCatalogEntry {
    name: string;
    count: number;
    style?: string;
    type?: string;
    description?: string;
}

/**
 * Convert the live AI Horde model list into NEVERMORE's provider-neutral catalog.
 * The Horde reference database supplies descriptive metadata, not verified
 * licensing or measured image-quality scores, so neither is fabricated here.
 */
export function buildHordeModelCatalog(models: HordeCatalogEntry[]): NevermoreModelRecord[] {
    return models
        .filter(model => Boolean(model.name))
        .map(model => {
            const name = model.name;
            const modelType = (model.type || "").toLowerCase();
            const isInpainting = name.toLowerCase().includes("inpainting") || modelType.includes("inpainting");
            const tasks: NevermoreTask[] = isInpainting
                ? ["inpainting"]
                : ["text-to-image", "image-to-image"];
            const styles = (model.style || "")
                .split(/[,|]/)
                .map(style => style.trim())
                .filter(Boolean);

            return {
                id: name,
                kind: "model",
                title: name,
                description: model.description,
                tags: styles,
                resourceUrl: "https://stablehorde.net/",
                provenance: {
                    sourceName: "AI Horde model reference",
                    sourceUrl: "https://github.com/db0/AI-Horde-image-model-reference",
                    retrievedAt: new Date().toISOString(),
                    licenseStatus: "unknown",
                    usageNotes: "Model metadata does not establish the model's license. Verify upstream terms before redistribution.",
                },
                capability: {
                    tasks,
                    styles,
                    supportsNegativePrompt: true,
                    supportsImageGuidance: !isInpainting,
                    supportsInpainting: isInpainting,
                },
                providerIds: ["stable-horde"],
            };
        });
}
