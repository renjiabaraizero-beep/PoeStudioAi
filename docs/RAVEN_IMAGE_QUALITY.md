# RAVEN image-quality review

## Purpose

A successful image response is not proof of a successful image. NEVERMORE must
separate technical output validation from visual-quality review.

## Required review dimensions

1. **Anatomical accuracy:** hands, fingers, wrists, arms, shoulders, joints,
   legs, hips, body proportions, and malformed or disconnected anatomy.
2. **Object and clothing interaction:** subject-to-furniture contact, clothing
   boundaries, straps, accessories, intersections, floating objects, and
   geometry that merges or passes through other geometry.
3. **Prompt adherence:** compare the result to the exact original request.
   Identify omitted requirements, unwanted additions, and violations of edit
   scope or preservation constraints.
4. **Visual coherence:** pose, perspective, contours, overlaps, and scene
   consistency.
5. **Technical integrity:** image decoding, format, and exact requested
   dimensions. This is a technical check, not a visual-quality score.

## Review behavior

- Record specific visible defects, their category, severity, confidence, and
  optional image region.
- Use `uncertain` or `needs-human-review` when the image cannot be assessed
  reliably. Do not invent defects or claim certainty.
- Never silently rewrite the user's prompt to compensate for a defect.
- Do not add details the user did not request as a correction.
- Keep the exact original request as the reference for prompt adherence.
- Keep local review data free of third-party prompt or image uploads.
- A valid PNG or correct resolution must never be reported as proof of good
  anatomy, object interaction, or prompt adherence.

## Current implementation boundary

The review rubric and typed assessment/observer contracts are implemented in
`src/services/raven/quality.ts`. The hybrid engine now calls the authenticated
`/api/raven/review` route after final image validation and displays structured
findings in the generation view. The Colab notebook loads the local
`Qwen/Qwen3.5-2B` vision-language model and serves reviews through the same
protected temporary gateway as Imagine. The model runs on available GPU memory
with a capped GPU allocation and CPU fallback. The live model load and an
end-to-end review still require a successful Colab session; when review is
unavailable, generation remains available and the result is explicitly marked
`not-assessed`. Raven reports defects but does not automatically alter prompts
or images. The observer interface is the integration point for a
free, locally running vision model when one is selected and tested on the
available Colab runtime.
