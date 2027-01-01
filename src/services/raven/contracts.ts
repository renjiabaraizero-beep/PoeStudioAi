/**
 * RAVEN <-> NEVERMORE request-understanding contracts.
 * The original request is immutable. Interpretation is structured metadata,
 * never a replacement or embellished generation prompt.
 */
export type RavenChangeScope =
    | "full-request" | "subject-only" | "background-only" | "clothing-only"
    | "pose-only" | "expression-only" | "style-only" | "lighting-only"
    | "composition-only" | "unspecified";
export type RavenConstraintKind = "must-include" | "must-not-include" | "preserve" | "change-only";
export interface RavenConstraint {
    kind: RavenConstraintKind;
    description: string;
    sourceText: string;
}
export interface RavenInterpretation {
    originalRequest: string;
    imagePrompt: string;
    intent: string;
    changeScope: RavenChangeScope;
    constraints: RavenConstraint[];
    preserveUnspecifiedDetails: boolean;
    needsClarification: boolean;
    isFollowUp: boolean;
    clarificationQuestion?: string;
    nsfw: boolean;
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
    interpret(request: string, context: RavenInterpretationContext, nsfw: boolean): Promise<RavenInterpretation>;
}
export type RavenOutcome =
    | "interpreted" | "clarification-needed" | "generation-started"
    | "generation-completed" | "generation-failed" | "user-correction";
export interface RavenEvent {
    requestId: string;
    outcome: RavenOutcome;
    timestamp: number;
    provider?: string;
    model?: string;
    durationMs?: number;
    errorCategory?: string;
    metadata?: Record<string, string | number | boolean | null>;
}
const scopes: RavenChangeScope[] = [
    "full-request","subject-only","background-only","clothing-only","pose-only",
    "expression-only","style-only","lighting-only","composition-only","unspecified"
];
const kinds: RavenConstraintKind[] = ["must-include","must-not-include","preserve","change-only"];
export function validateRavenInterpretation(
    value: RavenInterpretation, originalRequest: string, nsfw: boolean
): RavenInterpretation {
    if (!value || typeof value !== "object") throw new Error("RAVEN returned no interpretation.");
    if (value.originalRequest !== originalRequest) throw new Error("RAVEN changed the original user request.");
    if (value.imagePrompt !== originalRequest) throw new Error("RAVEN attempted to rewrite or embellish the generation prompt.");
    if (value.nsfw !== nsfw) throw new Error("RAVEN changed the user's NSFW setting.");
    if (typeof value.intent !== "string" || !value.intent.trim()) throw new Error("RAVEN returned no intent summary.");
    if (!scopes.includes(value.changeScope)) throw new Error("RAVEN returned an invalid change scope.");
    if (!Array.isArray(value.constraints)) throw new Error("RAVEN returned invalid constraints.");
    for (const constraint of value.constraints) {
        if (!constraint || !kinds.includes(constraint.kind) ||
            typeof constraint.description !== "string" || !constraint.description.trim() ||
            typeof constraint.sourceText !== "string" || !constraint.sourceText.trim() ||
            !originalRequest.includes(constraint.sourceText)) {
            throw new Error("RAVEN returned a constraint that is not grounded in the exact user wording.");
        }
    }
    if (value.preserveUnspecifiedDetails !== true) throw new Error("RAVEN must preserve all unspecified details.");
    if (typeof value.needsClarification !== "boolean") throw new Error("RAVEN omitted the clarification state.");
    if (typeof value.isFollowUp !== "boolean") throw new Error("RAVEN omitted the follow-up classification.");
    if (value.needsClarification && !value.clarificationQuestion?.trim()) {
        throw new Error("RAVEN requested clarification without a question.");
    }
    if (!Number.isFinite(value.confidence) || value.confidence < 0 || value.confidence > 1) {
        throw new Error("RAVEN returned an invalid confidence score.");
    }
    return value;
}
