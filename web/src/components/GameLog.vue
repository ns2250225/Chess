<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';

const props = defineProps<{
  logs: string[];
  messages: { role: 'ai' | 'player', content: string }[];
}>();

const messagesContainer = ref<HTMLElement | null>(null);

watch(() => props.messages, () => {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight;
    }
  });
}, { deep: true });

</script>

<template>
  <div class="flex flex-col h-full bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden">
    <!-- Game Log -->
    <div class="flex-1 p-4 overflow-y-auto" style="max-height: 100%;">
      <h3 class="text-lg font-bold mb-2 text-gray-700">游戏记录</h3>
      <ul class="space-y-1 text-sm text-gray-600 font-mono">
        <li v-for="(log, index) in logs" :key="index">
          {{ index + 1 }}. {{ log }}
        </li>
      </ul>
    </div>
  </div>
</template>
