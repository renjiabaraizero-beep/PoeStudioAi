/**
 * RAVEN <-> NEVERMORE shared contracts.
 *
 * RAVEN interprets conversational instructions. NEVERMORE owns generation and
 * provider execution. This boundary deliberately keeps the user's original
 * request and explicit constraints separate from any normalized image prompt.
 */

export type RavenChangeScope =
    | "full-request"
    | "subject-only"
    | "background-only"
    | "clothing-only"
    | "pose-only"
    | "expression-only"
    | "style-only"
    | "lighting-only"
    | "composition-only"
    | "unspecified";

export type RavenConstraintKind =
    | "must-include"
    | "must-not-include"
    | "preserve"
    | "change-only";

export interface RavenConstraint {
    kind: RavenConstraintKind;
    description: string;
    sourceText?: string;
}

export interface RavenInterpretation {
    /** Exact user wording. Never replace this with a rewritten version. */
    originalRequest: string;
    /** Prompt text intended for the image provider, without invented details. */
    imagePrompt: string;
    /** Short internal description of the requested operation. */
    intent: string;
    /** Scope of a requested edit. */
    changeScope: RavenChangeScope;
    /** Explicit requirements and exclusions extracted from the request. */
    constraints: RavenConstraint[];
    /** Details that must remain unchanged during a scoped edit. */
    preserveUnspecifiedDetails: boolean;
    /** True when a missing detail prevents faithful execution. */
    needsClarification: boolean;
    clarificationQuestion?: string;
    /** The NSFW choice is passed through, never inferred from wording. */
    nsfw: boolean;
    /** Confidence is diagnostic only; it must not override user instructions. */
    confidence: number;
}

export interface RavenConversationTurn {
    role: "user" | "assistant";
    content: string;
    createdAt: number;
}

export interface RavenInterpretationContext {
    conversation: RavenConversationTurn[];
    previousInterpretation?: RavenInterpretation;
}

export interface RavenInterpreter {
    interpret(
        request: string,
        context: RavenInterpretationContext,
        nsfw: boolean
    ): Promise<RavenInterpretation>;
}

export type RavenOutcome =
    | "interpreted"
    | "clarification-needed"
    | "generation-started"
    | "generation-completed"
    | "generation-failed"
    | "user-correction";

export interface RavenEvent {
    requestId: string;
    outcome: RavenOutcome;
    timestamp: number;
    provider?: string;
    model?: string;
    durationMs?: number;
    errorCategory?: string;
    /** Operational metadata only. Do not put prompts or image data here. */
    metadata?: Record<string, string | number | boolean | null>;
}

/**
 * Fail closed on malformed interpreter output. The original request and NSFW
 * preference are authoritative and cannot be rewritten by an interpreter.
 */
export function validateRavenInterpretation(
    value: RavenInterpretation,
    originalRequest: string,
    nsfw: boolean
): RavenInterpretation {
    if (!value || typeof value !== "object") {
        throw new Error("RAVEN returned no interpretation.");
    }
    if (value.originalRequest !== originalRequest) {
        throw new Error("RAVEN changed the original user request.");
    }
    if (value.nsfw !== nsfw) {
        throw new Error("RAVEN changed the user's NSFW setting.");
    }
    if (typeof value.imagePrompt !== "string" || !value.imagePrompt.trim()) {
        throw new Error("RAVEN returned an empty image prompt.");
    }
    if (!Array.isArray(value.constraints)) {
        throw new Error("RAVEN returned invalid constraints.");
    }
    if (typeof value.preserveUnspecifiedDetails !== "boolean") {
        throw new Error("RAVEN omitted the preservation policy.");
    }
    if (typeof value.needsClarification !== "boolean") {
        throw new Error("RAVEN omitted the clarification state.");
    }
    if (value.needsClarification && !value.clarificationQuestion?.trim()) {
        throw new Error("RAVEN requested clarification without a question.");
    }
    if (!Number.isFinite(value.confidence) || value.confidence < 0 || value.confidence > 1) {
        throw new Error("RAVEN returned an invalid confidence score.");
    }
    return value;
}
