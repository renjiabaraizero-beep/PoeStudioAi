<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { ElButton, ElInput } from 'element-plus';
import FormSwitch from '@/components/FormSwitch.vue';
import { generateHybridImage, type HybridStage } from '@/services/nevermore/hybridEngine';
import type { RavenImageQualityAssessment } from '@/services/raven/quality';
import type { RavenConversationTurn } from '@/services/raven/contracts';

const prompt = ref('');
const nsfw = ref(true);
const generating = ref(false);
const stageDetail = ref('Ready');
const errorMessage = ref('');
const imageUrl = ref<string | null>(null);
const qualityAssessment = ref<RavenImageQualityAssessment | null>(null);
const conversation = ref<RavenConversationTurn[]>([]);
const lastGeneratedImage = ref<Blob | null>(null);
let controller: AbortController | null = null;

const stageLabels: Record<HybridStage, string> = {
    'raven-understanding': 'Raven is understanding your request',
    'imagine-synthesis': 'Imagine is creating the image',
    'image-handoff': 'Preparing the image for refinement',
    'horde-refinement': 'Stable Horde is refining the image',
    'imagine-finishing': 'Imagine is finishing the image',
    validation: 'Validating the final image',
    'raven-review': 'Raven is reviewing image quality',
    complete: 'Complete',
};

async function generate() {
    if (generating.value || !prompt.value.trim()) return;

    const requestPrompt = prompt.value;
    generating.value = true;
    errorMessage.value = '';
    stageDetail.value = 'Starting the unified generator';
    controller = new AbortController();

    if (imageUrl.value) URL.revokeObjectURL(imageUrl.value);
    imageUrl.value = null;
    qualityAssessment.value = null;

    try {
        const result = await generateHybridImage({
            prompt: requestPrompt,
            nsfw: nsfw.value,
            conversation: conversation.value,
            previousImage: lastGeneratedImage.value || undefined,
            width: 768,
            height: 768,
            imagineModel: 'DreamShaper8_LCM',
            imagineBaseUrl: '/api/imagine',
            hordeDenoisingStrength: 0.18,
            signal: controller.signal,
            onStage: (stage, detail) => {
                stageDetail.value = detail || stageLabels[stage];
            },
        });
        imageUrl.value = URL.createObjectURL(result.image);
        lastGeneratedImage.value = result.image;
        qualityAssessment.value = result.qualityAssessment;
        conversation.value = [
            ...conversation.value,
            { role: 'user' as const, content: requestPrompt, createdAt: Date.now() },
        ].slice(-12);
        stageDetail.value = stageLabels.complete;
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
            stageDetail.value = 'Generation cancelled';
        } else {
            errorMessage.value = error instanceof Error ? error.message : String(error);
            stageDetail.value = 'Generation failed';
        }
    } finally {
        generating.value = false;
        controller = null;
    }
}

function cancelGeneration() {
    controller?.abort();
}

onUnmounted(() => {
    controller?.abort();
    if (imageUrl.value) URL.revokeObjectURL(imageUrl.value);
});
</script>

<template>
    <main class="nevermore-workspace">
        <header class="workspace-heading">
            <div>
                <div class="eyebrow">NEVERMORE IMAGE STUDIO</div>
                <h1>Create</h1>
                <p>One prompt. One unified generation engine.</p>
            </div>
            <div class="bridge-indicator" :aria-label="generating ? 'Hybrid generation in progress' : 'Unified hybrid engine'">
                <span class="bridge-orb" :class="{ active: generating }"></span>
                <div>
                    <strong>NEVERMORE ENGINE</strong>
                    <small>Imagine + Stable Horde unified engine</small>
                </div>
            </div>
        </header>

        <section class="creation-grid">
            <div class="creation-panel">
                <div class="panel-heading">
                    <span class="panel-kicker">01 / PROMPT</span>
                    <h2>Describe your image</h2>
                    <p>Enter the image prompt below.</p>
                </div>

                <el-input
                    v-model="prompt"
                    class="nevermore-prompt"
                    type="textarea"
                    :autosize="{ minRows: 7, maxRows: 16 }"
                    resize="vertical"
                    placeholder="Write your prompt..."
                    aria-label="Image prompt"
                />

                <div class="control-row">
                    <div>
                        <span class="panel-kicker">02 / CONTENT</span>
                        <strong>Content preference</strong>
                    </div>
                    <form-switch
                        label="Allow NSFW"
                        prop="nsfw"
                        v-model="nsfw"
                        info="Passes your content preference through the generation pipeline."
                    />
                </div>

                <div class="action-row">
                    <el-button
                        v-if="!generating"
                        type="primary"
                        class="create-button"
                        :disabled="!prompt.trim()"
                        @click="generate"
                    >Generate</el-button>
                    <el-button
                        v-else
                        type="danger"
                        class="create-button"
                        @click="cancelGeneration"
                    >Cancel generation</el-button>
                </div>
                <p v-if="generating" class="generation-status">{{ stageDetail }}</p>
                <p v-else-if="errorMessage" class="generation-error" role="alert">{{ errorMessage }}</p>
            </div>

            <section class="output-panel">
                <div class="output-heading">
                    <div>
                        <span class="panel-kicker">03 / OUTPUT</span>
                        <h2>Your creation</h2>
                    </div>
                    <span class="output-state">{{ generating ? 'GENERATING' : imageUrl ? 'COMPLETE' : 'READY' }}</span>
                </div>

                <div class="generated-image">
                    <div v-if="!imageUrl && !generating" class="empty-output">
                        <div class="empty-mark">N</div>
                        <strong>Your image will appear here</strong>
                        <span>Ready when you are.</span>
                    </div>
                    <div v-else-if="generating" class="empty-output">
                        <div class="generation-spinner"></div>
                        <strong>{{ stageDetail }}</strong>
                        <span>Imagine and Stable Horde are working on one image.</span>
                    </div>
                    <img
                        v-else-if="imageUrl"
                        class="hybrid-result-image"
                        :src="imageUrl"
                        alt="Generated image"
                    />
                </div>
                <section v-if="qualityAssessment" class="quality-review" aria-live="polite">
                    <div class="quality-review-heading">
                        <strong>Raven quality review</strong>
                        <span :class="'quality-status quality-' + qualityAssessment.status">
                            {{ qualityAssessment.status.replaceAll('-', ' ').toUpperCase() }}
                        </span>
                    </div>
                    <p>{{ qualityAssessment.summary }}</p>
                    <ul v-if="qualityAssessment.findings.length">
                        <li v-for="(finding, index) in qualityAssessment.findings" :key="index">
                            <span class="finding-severity">{{ finding.severity.toUpperCase() }}</span>
                            <strong>{{ finding.category.replaceAll('-', ' ') }}:</strong>
                            {{ finding.description }}
                            <small>{{ Math.round(finding.confidence * 100) }}% confidence</small>
                        </li>
                    </ul>
                    <p v-else-if="qualityAssessment.status === 'reviewed'" class="no-findings">
                        No clear visual defects were identified. This is an automated review, not a guarantee.
                    </p>
                </section>
            </section>
        </section>
    </main>
</template>

<style scoped>
.nevermore-workspace {
    --nm-purple: #a78bfa;
    --nm-purple-bright: #c4b5fd;
    max-width: 1500px;
    margin: 0 auto;
    padding: 34px clamp(18px, 3vw, 46px) 54px;
    color: #f2eff8;
}
.workspace-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 28px;
}
.eyebrow, .panel-kicker {
    color: var(--nm-purple);
    font-size: 10px;
    font-weight: 800;
    letter-spacing: .2em;
}
.workspace-heading h1 {
    margin: 7px 0 4px;
    font-size: clamp(30px, 4vw, 42px);
    letter-spacing: -.04em;
}
.workspace-heading p, .panel-heading p {
    margin: 0;
    color: #a9a3b5;
    font-size: 13px;
}
.bridge-indicator {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 13px 17px;
    border: 1px solid rgba(196,181,253,.2);
    border-radius: 12px;
    background: linear-gradient(135deg, rgba(36,27,53,.82), rgba(10,10,14,.86));
}
.bridge-indicator strong, .bridge-indicator small { display: block; }
.bridge-indicator strong { font-size: 11px; letter-spacing: .12em; }
.bridge-indicator small { margin-top: 4px; color: #918a9d; font-size: 10px; }
.bridge-link { color: var(--nm-purple-bright); padding: 0 4px; }
.bridge-orb {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #77717f;
    box-shadow: 0 0 12px rgba(160,150,170,.35);
}
.creation-grid {
    display: grid;
    grid-template-columns: minmax(320px, .88fr) minmax(420px, 1.12fr);
    gap: 22px;
    align-items: stretch;
}
.creation-panel, .output-panel {
    min-width: 0;
    border: 1px solid rgba(190,177,216,.17);
    border-radius: 18px;
    background: linear-gradient(145deg, rgba(25,21,34,.94), rgba(10,10,14,.94));
    box-shadow: 0 18px 55px rgba(0,0,0,.28), inset 0 1px rgba(255,255,255,.035);
}
.creation-panel { padding: clamp(20px, 2.5vw, 32px); }
.panel-heading h2, .output-heading h2 {
    margin: 8px 0 5px;
    font-size: 20px;
    letter-spacing: -.02em;
}
.panel-heading { margin-bottom: 18px; }
.nevermore-prompt { margin-bottom: 24px; }
.nevermore-prompt :deep(.el-textarea__inner) {
    min-height: 190px !important;
    padding: 17px;
    color: #f2eff8;
    line-height: 1.65;
    background: rgba(5,5,9,.78);
    border: 1px solid rgba(167,139,250,.26);
    border-radius: 12px;
    box-shadow: inset 0 2px 12px rgba(0,0,0,.35);
}
.nevermore-prompt :deep(.el-textarea__inner:focus) {
    border-color: rgba(196,181,253,.8);
    box-shadow: 0 0 0 3px rgba(167,139,250,.12);
}
.control-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 0;
    border-top: 1px solid rgba(190,177,216,.13);
    border-bottom: 1px solid rgba(190,177,216,.13);
}
.control-row > div:first-child strong { display: block; margin-top: 6px; font-size: 13px; }
.action-row { display: flex; margin-top: 22px; }
.create-button {
    width: 100%;
    min-height: 48px;
    margin: 0;
    border: 1px solid rgba(220,210,255,.38);
    border-radius: 10px;
    color: #100c18;
    font-weight: 800;
    letter-spacing: .04em;
    background: linear-gradient(110deg, #a78bfa, #d8d1e8 52%, #9c8ac7);
    box-shadow: 0 8px 24px rgba(139,92,246,.2);
}
.create-button:hover { filter: brightness(1.08); }
.output-panel { display: flex; flex-direction: column; padding: 22px; }
.output-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
}
.output-state {
    padding: 6px 9px;
    border: 1px solid rgba(167,139,250,.24);
    border-radius: 99px;
    color: #c4b5fd;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: .14em;
}
.generated-image {
    flex: 1;
    width: 100%;
    min-height: 460px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border: 1px solid rgba(190,177,216,.14);
    border-radius: 13px;
    background:
        radial-gradient(ellipse at 50% 45%, rgba(105,76,150,.16), transparent 55%),
        linear-gradient(145deg, rgba(5,5,9,.94), rgba(17,15,22,.94));
}
.generated-image :deep(.el-card__body) {
    width: 100%;
    min-height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
}
.empty-output {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
    color: #a8a1b3;
    text-align: center;
}
.empty-mark {
    display: grid;
    width: 58px;
    height: 58px;
    place-items: center;
    margin-bottom: 8px;
    border: 1px solid rgba(196,181,253,.3);
    border-radius: 17px;
    color: #c4b5fd;
    font-size: 28px;
    font-weight: 900;
    background: linear-gradient(145deg, rgba(167,139,250,.16), rgba(255,255,255,.025));
    box-shadow: 0 0 32px rgba(139,92,246,.12);
}
.empty-output strong { color: #e8e3ef; font-size: 13px; }
.empty-output span { color: #817a8d; font-size: 11px; }
.progress-title { margin-bottom: 8px; font-size: 18px; }
@media (max-width: 900px) {
    .creation-grid { grid-template-columns: 1fr; }
    .generated-image { min-height: 420px; }
}
@media (max-width: 600px) {
    .nevermore-workspace { padding: 22px 14px 70px; }
    .workspace-heading { align-items: flex-start; flex-direction: column; }
    .bridge-indicator { width: 100%; box-sizing: border-box; }
    .creation-panel, .output-panel { padding: 17px; }
    .generated-image { min-height: 340px; }
}
.bridge-orb.active {
    background: #c4b5fd;
    box-shadow: 0 0 16px rgba(196,181,253,.8);
    animation: nevermore-pulse 1.4s ease-in-out infinite;
}
.generation-status {
    margin: 14px 0 0;
    color: #c4b5fd;
    font-size: 12px;
}
.generation-error {
    margin: 14px 0 0;
    color: #fca5a5;
    font-size: 12px;
    line-height: 1.5;
}
.hybrid-result-image {
    display: block;
    width: 100%;
    height: 100%;
    max-height: 760px;
    object-fit: contain;
}
.generation-spinner {
    width: 38px;
    height: 38px;
    margin-bottom: 8px;
    border: 3px solid rgba(196,181,253,.18);
    border-top-color: #c4b5fd;
    border-radius: 50%;
    animation: nevermore-spin .85s linear infinite;
}
@keyframes nevermore-spin { to { transform: rotate(360deg); } }
@keyframes nevermore-pulse { 50% { opacity: .45; } }
</style>


<style scoped>
.quality-review {
    margin-top: 18px;
    padding: 15px 16px;
    border: 1px solid rgba(190,177,216,.17);
    border-radius: 12px;
    background: rgba(5,5,9,.55);
}
.quality-review-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.quality-review-heading strong { color:#e8e3ef; font-size:13px; }
.quality-status { font-size:9px; font-weight:800; letter-spacing:.1em; color:#c4b5fd; }
.quality-not-assessed, .quality-needs-human-review { color:#fbbf24; }
.quality-review > p { color:#a9a3b5; font-size:12px; line-height:1.55; }
.quality-review ul { margin:12px 0 0; padding:0; list-style:none; }
.quality-review li { padding:10px 0; border-top:1px solid rgba(190,177,216,.12); color:#d8d2e1; font-size:12px; line-height:1.5; }
.quality-review li small { display:block; margin-top:4px; color:#918a9d; }
.finding-severity { margin-right:7px; color:#fca5a5; font-size:9px; font-weight:800; }
.no-findings { color:#a7f3d0 !important; }
</style>
