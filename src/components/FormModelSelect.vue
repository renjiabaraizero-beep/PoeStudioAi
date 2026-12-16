<script setup lang="ts">
import {
    ElImage,
    ElCarousel,
    ElCarouselItem,
} from 'element-plus';
import FormSelect from './FormSelect.vue';
import InfoTooltip from './InfoTooltip.vue';
import { useGeneratorStore } from '@/stores/generator';
const store = useGeneratorStore();
</script>

<template>
    <form-select
        label="Model(s)"
        prop="models"
        v-model="store.multiSelect.model.selected"
        :options="store.filteredAvailableModels"
        filterable
        multiple
        placement="top" 
        v-if="store.multiSelect.model.enabled"
        class="multi-model-select"
    />
    <form-select label="Model" prop="model" :options="store.filteredAvailableModels" v-model="store.selectedModelChoice" filterable v-else>
        <template #label>
            <div style="display: flex; align-items: center; width: 100%">
                <div style="margin-right: 5px">Model</div>
                <InfoTooltip>
                    <div>Model Description: {{store.modelDescription}}</div>
                    <el-carousel
                        v-if="store.selectedModelData?.showcases"
                        style="margin-top: 10px"
                        :autoplay="false"
                        indicator-position="none"
                        :arrow="store.selectedModelData.showcases.length === 1 ? 'never' : 'always'"
                        height="220px"
                    >
                        <el-carousel-item v-for="showcase in store.selectedModelData.showcases" :key="showcase">
                            <el-image :src="showcase" />
                        </el-carousel-item>
                    </el-carousel>
                </InfoTooltip>
            </div>
        </template>
    </form-select>
    <div
        v-if="!store.multiSelect.model.enabled && store.nevermoreModelMatches.length"
        class="nevermore-recommendation"
        role="status"
    >
        <div class="nevermore-recommendation__heading">
            <strong>NEVERMORE recommendation</strong>
            <span>{{ store.nevermoreModelMatches[0].model.title }}</span>
        </div>
        <div class="nevermore-recommendation__reasons">
            {{ store.nevermoreModelMatches[0].reasons.join(' · ') || 'Compatible with the selected generation task.' }}
        </div>
        <div
            v-for="warning in store.nevermoreModelMatches[0].warnings"
            :key="warning"
            class="nevermore-recommendation__warning"
        >
            {{ warning }}
        </div>
    </div>
</template>

<style>
.multi-model-select > .el-form-item__content > .el-select {
    min-width: 80%
}
.nevermore-recommendation {
    margin: 6px 0 14px 140px;
    padding: 10px 12px;
    border-left: 3px solid var(--el-color-primary);
    background: var(--el-fill-color-light);
    border-radius: 4px;
    font-size: 12px;
    line-height: 1.5;
}
.nevermore-recommendation__heading {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: baseline;
}
.nevermore-recommendation__heading strong {
    color: var(--el-color-primary);
}
.nevermore-recommendation__reasons {
    margin-top: 3px;
    color: var(--el-text-color-regular);
}
.nevermore-recommendation__warning {
    margin-top: 3px;
    color: var(--el-color-warning);
}
@media (max-width: 768px) {
    .nevermore-recommendation {
        margin-left: 0;
    }
}
</style>