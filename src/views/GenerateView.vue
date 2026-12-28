<script setup lang="ts">
import { computed } from 'vue';
import { ElButton, ElCard, ElInput } from 'element-plus';
import { useGeneratorStore } from '@/stores/generator';
import { useUIStore } from '@/stores/ui';
import { useVideoStore } from '@/stores/video';
import FormSwitch from '@/components/FormSwitch.vue';
import ImageProgress from '@/components/ImageProgress.vue';
import GeneratedCarousel from '@/components/GeneratedCarousel.vue';
import { useEllipsis } from '@/utils/useEllipsis';
import { formatSeconds } from '@/utils/format';

const store = useGeneratorStore();
const uiStore = useUIStore();
const videoStore = useVideoStore();
const { ellipsis } = useEllipsis();

const pendingRequests = computed(() => store.queue.filter(el => el.jobId === '' || !el.waitData));

function formatEST(seconds: number) {
    return "EST: " + formatSeconds(seconds, true, { days: true, hours: true, minutes: true, seconds: true });
}

function generate() {
    store.generateImage('Text2Img');
}
</script>

<template>
    <main class="nevermore-workspace">
        <header class="workspace-heading">
            <div>
                <div class="eyebrow">NEVERMORE IMAGE STUDIO</div>
                <h1>Create</h1>
                <p>Write your prompt. Set your content preference. Generate.</p>
            </div>
            <div class="bridge-indicator" aria-label="Raven bridge is not connected">
                <span class="bridge-orb"></span>
                <div>
                    <strong>NEVERMORE <span class="bridge-link">↔</span> RAVEN</strong>
                    <small>Bridge connection not configured</small>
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
                    v-model="store.prompt"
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
                        v-model="store.nsfw"
                        info="When enabled, NEVERMORE may return images flagged as NSFW."
                    />
                </div>

                <div class="action-row">
                    <el-button
                        v-if="!store.generating"
                        type="primary"
                        class="create-button"
                        :disabled="!store.prompt.trim()"
                        @click="generate"
                    >Generate</el-button>
                    <el-button
                        v-else
                        type="danger"
                        class="create-button"
                        :disabled="store.cancelled"
                        @click="() => {
                            store.cancelled = true;
                            videoStore.cancelGeneration();
                        }"
                    >Cancel generation</el-button>
                </div>
            </div>

            <section class="output-panel">
                <div class="output-heading">
                    <div>
                        <span class="panel-kicker">03 / OUTPUT</span>
                        <h2>Your creation</h2>
                    </div>
                    <span class="output-state">{{ store.generating ? 'GENERATING' : store.outputs.length ? 'COMPLETE' : 'READY' }}</span>
                </div>

                <el-card
                    class="generated-image"
                    v-loading="store.generating && !store.generatingVideo && uiStore.progress === 0 ? {
                        text: `Waiting for request(s) to upload${ellipsis}`,
                        background: 'rgba(0, 0, 0, 0.65)'
                    } : false"
                >
                    <div v-if="!store.generating && store.outputs.length === 0" class="empty-output">
                        <div class="empty-mark">N</div>
                        <strong>Your image will appear here</strong>
                        <span>Ready when you are.</span>
                    </div>

                    <image-progress
                        :est="videoStore.generationData.est === Infinity ? `Loading${ellipsis}` : formatEST(videoStore.generationData.est)"
                        :progress="videoStore.generationData.ratio * 100"
                        :total="store.queue.reduce((prev, curr) => prev + (curr.params?.n ?? 0), 0)"
                        :gathered="store.gatheredImages"
                        @show-generated="uiStore.showGeneratedImages = true"
                        v-if="!uiStore.showGeneratedImages && store.generatingVideo"
                    >
                        <template #status>
                            <div class="progress-title">Video status</div>
                            <div v-if="videoStore.generationData.ratio">
                                Completed: {{ Math.floor(videoStore.generationData.ratio * 100) }}% ·
                                Processed: {{ videoStore.generationData.time }}s / {{ videoStore.generationData.duration }}s
                            </div>
                            <div v-else>Pending video generation{{ ellipsis }}</div>
                        </template>
                    </image-progress>

                    <image-progress
                        :est="formatEST(Math.round((store.queueStatus?.wait_time as number) * (pendingRequests.length + 1)))"
                        :progress="uiStore.progress"
                        :failed="store.queue.filter(el => el.failed).reduce((prev, curr) => prev + (curr.params?.n ?? 0), 0)"
                        :total="store.queue.reduce((prev, curr) => prev + (curr.params?.n ?? 0), 0)"
                        :gathered="store.gatheredImages"
                        :pending-requests="pendingRequests"
                        :queue-status="store.queueStatus"
                        @show-generated="uiStore.showGeneratedImages = true"
                        v-if="!uiStore.showGeneratedImages && uiStore.progress"
                    />

                    <generated-carousel v-if="uiStore.showGeneratedImages && store.outputs.length !== 0" />
                </el-card>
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
</style>
