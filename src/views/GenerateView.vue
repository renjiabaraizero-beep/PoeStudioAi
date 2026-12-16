<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useGeneratorStore } from '@/stores/generator';
import {
    type FormRules,
    ElCollapse,
    ElCollapseItem,
    ElForm,
    ElButton,
    ElCard,
    ElMenu,
    vLoading,
    ElLoading,
    ElTooltip,
    ElRow,
    ElCol
} from 'element-plus';
import {
    Comment,
    PictureFilled,
    MagicStick,
} from '@element-plus/icons-vue';
import BrushFilled from '../components/icons/BrushFilled.vue';
import StarEdit24Regular from '../components/icons/StarEdit24Regular.vue';
import ImageSearch from '../components/icons/ImageSearch.vue';
import ImageProgress from '../components/ImageProgress.vue';
import FormSlider from '../components/FormSlider.vue';
import FormSelect from '../components/FormSelect.vue';
import FormInput from '../components/FormInput.vue';
import FormSwitch from '../components/FormSwitch.vue';
import FormModelSelect from '../components/FormModelSelect.vue';
import FormPromptInput from '../components/FormPromptInput.vue';
import GeneratedCarousel from '../components/GeneratedCarousel.vue'
import CustomCanvas from '../components/CustomCanvas.vue';
import GeneratorMenuItem from '../components/GeneratorMenuItem.vue';
import DialogList from '../components/DialogList.vue';
import RatingView from '../components/RatingView.vue';
import BaseLink from '../components/BaseLink.vue';
import { useUIStore } from '@/stores/ui';
import { useOptionsStore } from '@/stores/options';
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';
import handleUrlParams from "@/router/handleUrlParams";
import { useRatingStore } from '@/stores/rating';
import InterrogationView from '@/components/InterrogationView.vue';
import { useEllipsis } from '@/utils/useEllipsis';
import { useVideoStore } from '@/stores/video';
import { formatSeconds } from '@/utils/format';

const breakpoints = useBreakpoints(breakpointsTailwind);
const isMobile = breakpoints.smallerOrEqual('md');

const store = useGeneratorStore();
const uiStore = useUIStore();
const optionsStore = useOptionsStore();
const ratingStore = useRatingStore();
const videoStore = useVideoStore();
const { ellipsis } = useEllipsis();

const negativePromptLibrary = ref(false);

const pendingRequests = computed(() => store.queue.filter(el => el.jobId === '' || !el.waitData));

const rules = reactive<FormRules>({
    prompt: [{
        required: true,
        message: 'Please input prompt',
        trigger: 'change'
    }],
    apiKey: [{
        required: true,
        message: 'Please input API Key',
        trigger: 'change'
    }]
});

function formatEST(seconds: number) {
    return "EST: " + formatSeconds(seconds, true, { days: true, hours: true, minutes: true, seconds: true })
}

function disableBadge() {
    if (!store.validGeneratorTypes.includes(store.generatorType)) uiStore.showGeneratorBadge = false;
}

function onMenuChange(key: any) {
    store.generatorType = key;
    disableBadge();
    console.log(key)
}

const availablePostProcessors = computed(() => {
    const upscalersDisabled = 
        store.postProcessors.includes("RealESRGAN_x4plus_anime_6B") ||
        store.postProcessors.includes("RealESRGAN_x4plus") ||
        store.postProcessors.includes("NMKD_Siax") ||
        store.postProcessors.includes("4x_AnimeSharp");

    const upscalerDisabled = (name: string) => !store.postProcessors.includes(name as any) && upscalersDisabled;

    return [
        "GFPGAN",
        "CodeFormers",
        { label: "RealESRGAN_x4plus", value: "RealESRGAN_x4plus", disabled: upscalerDisabled("RealESRGAN_x4plus") }, 
        { label: "RealESRGAN_x4plus_anime_6B", value: "RealESRGAN_x4plus_anime_6B", disabled: upscalerDisabled("RealESRGAN_x4plus_anime_6B") },
        { label: "NMKD_Siax", value: "NMKD_Siax", disabled: upscalerDisabled("NMKD_Siax") },
        { label: "4x_AnimeSharp", value: "4x_AnimeSharp", disabled: upscalerDisabled("4x_AnimeSharp") },
        "strip_background"
    ]
})

disableBadge();
handleUrlParams();
</script>

<template>
    <el-menu
        :default-active="store.generatorType"
        :collapse="true"
        @select="onMenuChange"
        :mode="isMobile ? 'horizontal' : 'vertical'"
        :class="isMobile ? 'mobile-generator-types' : 'generator-types'"
        :style="isMobile ? 'overflow-x: auto' : ''"
    >
        <GeneratorMenuItem index="Text2Img"      :icon-one="Comment"           :icon-two="PictureFilled" :isMobile="isMobile" />
        <GeneratorMenuItem index="Img2Img"       :icon-one="PictureFilled"     :icon-two="PictureFilled" :isMobile="isMobile" />
        <GeneratorMenuItem index="Inpainting"    :icon-one="BrushFilled"       :icon-two="PictureFilled" :isMobile="isMobile" />
        <GeneratorMenuItem index="Rating"        :icon-one="StarEdit24Regular" :isMobile="isMobile" />
        <GeneratorMenuItem index="Interrogation" :icon-one="ImageSearch"       :isMobile="isMobile" />
    </el-menu>
    <div class="form">
        <div v-if="store.generatorType === 'Rating'" style="padding-bottom: 50px;">
            <h1 style="margin: 0">Image Rating</h1>
            <div>Rate images based on aesthetics to gain kudos and help <BaseLink href="https://laion.ai/">LAION</BaseLink> - the non-profit who helped train Stable Diffusion - improve their datasets!</div>
            <div v-if="optionsStore.apiKey === '0000000000' || optionsStore.apiKey === ''">You have rated a total of <strong>{{ ratingStore.imagesRated }}</strong> images! <BaseLink router href="/options">Sign in</BaseLink> using your API key to start earning kudos.</div>
            <div v-else>From rating a total of <strong>{{ ratingStore.imagesRated }}</strong> images, you have gained <strong>{{ ratingStore.kudosEarned }}</strong> kudos!</div>
            <el-button
                @click="() => ratingStore.updateRatingInfo()"
                v-if="!ratingStore.currentRatingInfo.id"
                :disabled="ratingStore.submitted"
                style="margin-top: 10px"
                size="large"
            >{{ ratingStore.submitted ? "Loading image..." : "Start rating!"}}</el-button>
            <RatingView
                :id="ratingStore.currentRatingInfo.id || ''"
                :image-source="ratingStore.currentRatingInfo.url || ''"
                :submitted="ratingStore.submitted"
                @onRatingSubmit="ratingStore.submitRating"
            />
        </div>
        <div v-else-if="store.generatorType === 'Interrogation'" style="padding-bottom: 50px;">
            <h1 style="margin: 0">Interrogation</h1>
            <div>Interrogate images to get their predicted descriptions, tags, and NSFW status.</div>
            <InterrogationView />
        </div>
        <el-form
            label-position="left"
            label-width="140px"
            :model="store"
            class="container"
            :rules="rules"
            @submit.prevent
            v-else
        >
            <div class="sidebar">
                <div class="prompt-panel">
                    <div class="prompt-panel-heading">
                        <span class="prompt-panel-title">Describe your image</span>
                        <span class="prompt-panel-caption">Write naturally. Be specific about the subject, setting, lighting, and style.</span>
                    </div>
                    <form-prompt-input />
                </div>
                <el-collapse v-model="uiStore.activeCollapse" style="margin-bottom: 24px">
                    <el-collapse-item title="Optional settings" name="1">
                        <form-input
                            label="Negative Prompt"
                            prop="negativePrompt"
                            v-model="store.negativePrompt"
                            :autosize="{ maxRows: 6 }"
                            resize="vertical"
                            type="textarea"
                            placeholder="What should the image avoid?"
                            info="Optional. Describe elements you do not want in the image."
                        >
                            <template #inline>
                                <el-button class="small-btn" style="margin-top: 2px" @click="() => store.pushToNegativeLibrary(store.negativePrompt)" text>Save preset</el-button>
                                <el-button class="small-btn" style="margin-top: 2px" @click="() => negativePromptLibrary = true" text>Load preset</el-button>
                            </template>
                        </form-input>
                        <form-input label="Seed" prop="seed" v-model="store.params.seed" placeholder="Leave blank for a random result">
                            <template #append>
                                <el-tooltip content="Generate a random seed" placement="top">
                                    <el-button :icon="MagicStick" @click="() => store.params.seed = Math.abs((Math.random() * 2 ** 32) | 0).toString()" />
                                </el-tooltip>
                            </template>
                        </form-input>
                        <form-model-select />
                        <form-select
                            label="Post-processors"
                            prop="postProcess"
                            v-model="store.postProcessors"
                            :options="availablePostProcessors"
                            info="Optional finishing tools for face restoration, upscaling, or background removal."
                            multiple
                        />
                        <form-switch
                            label="Allow NSFW"
                            prop="nsfw"
                            v-model="store.nsfw"
                            info="When disabled, generated images flagged as NSFW are censored."
                        />
                        <form-slider
                            v-if="store.sourceGeneratorTypes.includes(store.generatorType)"
                            label="Image strength"
                            prop="denoise"
                            v-model="store.params.denoising_strength"
                            :min="store.minDenoise"
                            :max="store.maxDenoise"
                            :step="0.01"
                            info="Lower values preserve more of the uploaded image. Higher values allow more change."
                        />
                    </el-collapse-item>
                </el-collapse>
            </div>
            <div class="main">
                <el-button @click="() => store.resetStore()" class="reset-btn">Reset</el-button>
                <el-button
                    v-if="!store.generating"
                    type="primary"
                    class="generate-cancel-btn"
                    @click="() => store.generateImage(store.generatorType)"
                >
                    <span>
                        Generate {{ store.totalImageCount }} image{{ store.totalImageCount === 1 ? "" : "s" }}
                        <span v-if="store.totalImageCount > 3 && store.createVideo">
                            + {{ Math.round(store.totalImageCount / videoStore.initFramerate * 100) / 100 }}s video
                        </span>
                        <span v-if="optionsStore.apiKey !== '0000000000' && optionsStore.apiKey !== ''">
                            ({{ optionsStore.allowLargerParams === 'Enabled' ? store.canGenerate ? '✅ ' : '❌ ' : '' }}{{ store.kudosCost.toFixed(2) }} kudos{{ store.canGenerate ? '' : ' required' }})
                        </span>
                    </span>
                </el-button>
                <el-button
                    v-if="store.generating"
                    type="danger"
                    class="generate-cancel-btn"
                    :disabled="store.cancelled"
                    @click="() => {
                        store.cancelled = true;
                        videoStore.cancelGeneration();
                    }"
                >Cancel</el-button>
            </div>
            <div class="image center-horizontal">
                <el-card
                    class="center-both generated-image"
                    v-loading="store.generating && !store.generatingVideo && uiStore.progress === 0 ? {
                        text: `Waiting for request(s) to upload${ellipsis}${'&nbsp;'.repeat(3 - ellipsis.length)}`,
                        background: 'rgba(0, 0, 0, 0.5)'
                    } : false"
                >
                    <div v-if="!store.generating && store.outputs.length == 0">
                        <CustomCanvas v-if="/Inpainting/.test(store.generatorType)" />
                        <CustomCanvas v-if="/Img2Img/.test(store.generatorType)" />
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
                            <div style="font-size: 18px">Video Status</div>
                            <div v-if="videoStore.generationData.ratio">
                                <span>Completed: {{ Math.floor(videoStore.generationData.ratio * 100) }}% - </span>
                                <span>Processed: {{ videoStore.generationData.time }}s / {{ videoStore.generationData.duration }}s</span>
                            </div>
                            <div v-else>
                                <span>Pending video generation{{ellipsis}}</span>
                            </div>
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
            </div>
        </el-form>
    </div>
    <DialogList
        v-model="negativePromptLibrary"
        title="Negative Prompts"
        :list="store.negativePromptLibrary"
        empty-description="No negative prompts found"
        search-empty-description="Found no matching negative prompt(s) from your search."
        search-text="Search by prompt"
        deleteText="Delete preset"
        useText="Use preset"
        @use="negPrompt => store.negativePrompt = negPrompt"
        @delete="() => store.removeFromNegativeLibrary"
    />
</template>

<style>
:root {
    --sidebar-width: 70px
}

.small-btn {
    padding: 6px 8px;
    height: unset;
}

.generator-types {
    position: fixed;
    height: calc(100vh - 67px);
    top: 67px;
}

.mobile-generator-types {
    width: 100%
}

.generated-image {
    aspect-ratio: 1 / 1;
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
}

.generated-image > .el-card__body {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
}

.el-collapse, .sidebar-container {
    width: 100%
}

.form {
    padding-left: 20px;
    margin-left: var(--sidebar-width);
}

.main {
    grid-area: main;
    display: flex;
    justify-content: center;
}


.generate-cancel-btn {
    width: 80%;
}

.sidebar {
    grid-area: sidebar;
    max-width: 90%;
}

.image {
    grid-area: image;
}

.container {
    display: grid;
    height: 75vh;
    grid-template-columns: 50% 50%;
    grid-template-rows: 40px 95%;
    grid-template-areas:
        "sidebar main"
        "sidebar image";
}

@media only screen and (max-width: 1280px) {
    .generated-image > .el-card__body {
        height: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .generated-image {
        width: 80%;
        height: 100%;
    }

    .container {
        display: grid;
        height: 110vh;
        grid-template-rows: minmax(400px, 45vh) 65px 60%;
        grid-template-columns: 100%;
        gap: 10px;
        grid-template-areas:
            "image"
            "main"
            "sidebar";
    }

    .sidebar {
        max-width: 100%;
    }

    .main {
        flex-wrap: wrap;
        gap: 5px;
    }

    .main > * {
        width: 100% !important;
        margin: 0 !important;
    }

    .reset-btn {
        order: 1;
    }

    .generate-cancel-btn {
        order: 0;
    }
}

@media only screen and (max-width: 768px) {
    .generated-image {
        width: 100%;
        height: 100%;
    }

    .container {
        grid-template-rows: minmax(400px, 50vh) 65px 60%;
    }

    .form {
        padding-top: 20px;
        padding-left: 0;
        margin-left: 0;
    }
}

</style>
