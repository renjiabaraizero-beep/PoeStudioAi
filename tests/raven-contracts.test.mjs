import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/services/raven/contracts.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
    },
}).outputText;
const sandbox = { exports: {}, module: { exports: {} } };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(compiled, sandbox, { filename: "raven-contracts.js" });
const { validateRavenInterpretation } = sandbox.module.exports;

const originalRequest = "Change only the background to a rainy city. Keep the person unchanged.";
const valid = () => ({
    originalRequest,
    imagePrompt: originalRequest,
    intent: "Change the background while preserving the person.",
    changeScope: "background-only",
    constraints: [
        {
            kind: "change-only",
            description: "Change only the background.",
            sourceText: "Change only the background",
        },
        {
            kind: "preserve",
            description: "Keep the person unchanged.",
            sourceText: "Keep the person unchanged",
        },
    ],
    preserveUnspecifiedDetails: true,
    needsClarification: false,
    isFollowUp: true,
    nsfw: false,
    confidence: 0.98,
});

test("accepts a grounded interpretation without rewriting the prompt", () => {
    const result = validateRavenInterpretation(valid(), originalRequest, false);
    assert.equal(result.imagePrompt, originalRequest);
    assert.equal(result.isFollowUp, true);
});

test("rejects any rewritten or embellished image prompt", () => {
    const result = valid();
    result.imagePrompt += " cinematic lighting";
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /rewrite or embellish/);
});

test("rejects a changed NSFW setting", () => {
    const result = valid();
    result.nsfw = true;
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /NSFW setting/);
});

test("rejects constraints that are not exact substrings of the request", () => {
    const result = valid();
    result.constraints[0].sourceText = "Add a red sports car";
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /not grounded/);
});

test("rejects malformed constraint kinds and change scopes", () => {
    const badKind = valid();
    badKind.constraints[0].kind = null;
    assert.throws(() => validateRavenInterpretation(badKind, originalRequest, false), /not grounded/);

    const badScope = valid();
    badScope.changeScope = {};
    assert.throws(() => validateRavenInterpretation(badScope, originalRequest, false), /invalid change scope/);
});

test("requires preservation of unspecified details", () => {
    const result = valid();
    result.preserveUnspecifiedDetails = false;
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /preserve all unspecified details/);
});

test("requires a clarification question when clarification is requested", () => {
    const result = valid();
    result.needsClarification = true;
    result.clarificationQuestion = "   ";
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /without a question/);
});

test("requires an explicit follow-up classification", () => {
    const result = valid();
    delete result.isFollowUp;
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /follow-up classification/);
});

test("rejects confidence values outside the valid range", () => {
    const result = valid();
    result.confidence = 1.5;
    assert.throws(() => validateRavenInterpretation(result, originalRequest, false), /confidence score/);
});
