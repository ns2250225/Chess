<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { ChessLogic, type Side, type PieceType } from '../utils/ChessLogic';

const props = defineProps<{
  game: ChessLogic;
  playerSide: Side;
  tauntMessage?: string;
  checkAlert?: string;
}>();

const emit = defineEmits(['move']);

const selected = ref<{ r: number, c: number } | null>(null);
const showTaunt = ref(false);
const showCheck = ref(false);

watch(() => props.tauntMessage, (newMsg) => {
  if (newMsg) {
    showTaunt.value = true;
    setTimeout(() => {
      showTaunt.value = false;
    }, 4000); // Hide after 4 seconds
  }
});

watch(() => props.checkAlert, (newMsg) => {
  if (newMsg) {
    showCheck.value = true;
    setTimeout(() => {
      showCheck.value = false;
    }, 2000);
  }
});

const board = computed(() => props.game.board);
const turn = computed(() => props.game.turn);
const winner = computed(() => props.game.winner);

const pieceChars: Record<PieceType, Record<Side, string>> = {
  k: { red: '帅', black: '将' },
  a: { red: '仕', black: '士' },
  b: { red: '相', black: '象' },
  n: { red: '马', black: '马' },
  r: { red: '车', black: '车' },
  c: { red: '炮', black: '炮' },
  p: { red: '兵', black: '卒' },
};

const getPiece = (r: number, c: number) => {
  // If player plays black, we flip the board view
  // Internal logic: r0 is top (Black), r9 is bottom (Red)
  // If player is Red: display r0 at top, r9 at bottom. (Standard)
  // If player is Black: display r9 at top, r0 at bottom? 
  // Usually Xiangqi board is static, Red at bottom. 
  // Let's keep board static for now, just restrict clicks.
  // Or do we want to flip the board?
  // Let's keep it simple: Board always Red at bottom.
  if (r < 0 || r >= 10 || c < 0 || c >= 9) return null;
  return board.value[r]?.[c];
};

const handleSquareClick = (r: number, c: number) => {
  if (winner.value) return;
  
  // Prevent player from moving when it's not their turn
  if (turn.value !== props.playerSide) return;

  const piece = getPiece(r, c);
  
  if (selected.value) {
    if (selected.value.r === r && selected.value.c === c) {
      selected.value = null;
      return;
    }
    
    if (piece && piece.side === turn.value) {
      selected.value = { r, c };
      return;
    }
    
    if (props.game.isValidMove(selected.value, { r, c }, props.game.getPiece(selected.value.r, selected.value.c)!)) {
         const from = selected.value;
         const to = { r, c };
         
         // Generate notation BEFORE moving
         const notation = props.game.toChineseNotation({ from, to });
         
         const success = props.game.move(from, to);
         if (success) {
             selected.value = null;
             emit('move', { from, to, notation });
         }
    }
  } else {
    if (piece && piece.side === turn.value) {
      selected.value = { r, c };
    }
  }
};

const isSelected = (r: number, c: number) => {
  return selected.value?.r === r && selected.value?.c === c;
};

</script>

<template>
  <div class="flex flex-col items-center">
    <div class="mb-4 text-xl font-bold">
      <span v-if="winner" class="text-red-600">获胜者：{{ winner === 'red' ? '红方' : '黑方' }}</span>
      <span v-else>当前回合：<span :class="turn === 'red' ? 'text-red-600' : 'text-black'">{{ turn === 'red' ? '红方' : '黑方' }}</span></span>
    </div>

    <div class="relative bg-amber-100/50 md:bg-amber-100 p-1 md:p-3 rounded-none md:rounded-lg shadow-none md:shadow-xl border-0 md:border-4 border-amber-800 aspect-[360/410] mx-auto overflow-hidden md:overflow-visible flex-shrink-0" style="width: min(100vw, 85vh * 360 / 410); max-width: 600px;">
      <!-- Check Alert Overlay -->
      <div v-if="showCheck" class="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
         <div class="bg-red-600 text-white text-6xl font-bold px-8 py-4 rounded-lg shadow-2xl animate-pulse border-4 border-yellow-400 bg-opacity-90">
            将军!
         </div>
      </div>
      <!-- Board Lines -->
      <div class="absolute inset-0 pointer-events-none p-1 md:p-4">
        <svg width="100%" height="100%" viewBox="0 0 360 410" xmlns="http://www.w3.org/2000/svg">
             <defs>
               <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                 <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#5D4037" stroke-width="1"/>
               </pattern>
             </defs>
             
             <!-- Main Grid -->
             <g transform="translate(20, 20)">
                <!-- 10 Horizontal Lines -->
                <line x1="0" y1="0" x2="320" y2="0" stroke="#5D4037" stroke-width="2" />
                <line x1="0" y1="40" x2="320" y2="40" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="80" x2="320" y2="80" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="120" x2="320" y2="120" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="160" x2="320" y2="160" stroke="#5D4037" stroke-width="2" />
                <!-- River Gap -->
                <line x1="0" y1="200" x2="320" y2="200" stroke="#5D4037" stroke-width="2" />
                <line x1="0" y1="240" x2="320" y2="240" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="280" x2="320" y2="280" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="320" x2="320" y2="320" stroke="#5D4037" stroke-width="1" />
                <line x1="0" y1="360" x2="320" y2="360" stroke="#5D4037" stroke-width="2" />

                <!-- 9 Vertical Lines (Top) -->
                <line x1="0" y1="0" x2="0" y2="160" stroke="#5D4037" stroke-width="2" />
                <line x1="40" y1="0" x2="40" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="80" y1="0" x2="80" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="120" y1="0" x2="120" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="160" y1="0" x2="160" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="200" y1="0" x2="200" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="240" y1="0" x2="240" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="280" y1="0" x2="280" y2="160" stroke="#5D4037" stroke-width="1" />
                <line x1="320" y1="0" x2="320" y2="160" stroke="#5D4037" stroke-width="2" />

                <!-- 9 Vertical Lines (Bottom) -->
                <line x1="0" y1="200" x2="0" y2="360" stroke="#5D4037" stroke-width="2" />
                <line x1="40" y1="200" x2="40" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="80" y1="200" x2="80" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="120" y1="200" x2="120" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="160" y1="200" x2="160" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="200" y1="200" x2="200" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="240" y1="200" x2="240" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="280" y1="200" x2="280" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="320" y1="200" x2="320" y2="360" stroke="#5D4037" stroke-width="2" />
                
                <!-- Palaces -->
                <line x1="120" y1="0" x2="200" y2="80" stroke="#5D4037" stroke-width="1" />
                <line x1="200" y1="0" x2="120" y2="80" stroke="#5D4037" stroke-width="1" />
                
                <line x1="120" y1="280" x2="200" y2="360" stroke="#5D4037" stroke-width="1" />
                <line x1="200" y1="280" x2="120" y2="360" stroke="#5D4037" stroke-width="1" />
                
                <!-- River Text -->
                <text x="80" y="190" font-size="20" fill="#5D4037" font-family="KaiTi, serif">楚河</text>
                <text x="200" y="190" font-size="20" fill="#5D4037" font-family="KaiTi, serif">汉界</text>
             </g>
           </svg>
      </div>

      <!-- Pieces Grid -->
      <div class="relative w-full h-full grid grid-cols-9 grid-rows-10 p-1 md:p-4">
        <div 
          v-for="r in 10" 
          :key="`row-${r}`"
          class="contents"
        >
          <div 
            v-for="c in 9" 
            :key="`col-${c}`"
            class="relative flex items-center justify-center cursor-pointer"
            @click="handleSquareClick(r-1, c-1)"
          >
             <!-- Selection Highlight -->
             <div v-if="isSelected(r-1, c-1)" class="absolute w-[90%] aspect-square rounded-full border-2 border-blue-500 animate-pulse z-0"></div>
             
             <!-- Piece -->
             <div 
               v-if="getPiece(r-1, c-1)"
               class="w-[92%] aspect-square rounded-full flex items-center justify-center shadow-sm md:shadow-md z-10 select-none text-lg sm:text-2xl md:text-3xl lg:text-4xl font-bold border md:border-2"
               :class="[
                 getPiece(r-1, c-1)?.side === 'red' 
                   ? 'bg-red-100 text-red-700 border-red-700' 
                   : 'bg-stone-200 text-black border-black'
               ]"
             >
               {{ pieceChars[getPiece(r-1, c-1)!.type][getPiece(r-1, c-1)!.side] }}
             </div>
          </div>
        </div>
      </div>
      
      <!-- Taunt Overlay -->
      <transition name="fade">
        <div v-if="tauntMessage && showTaunt" class="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
           <div class="bg-black/80 text-white p-4 rounded-xl shadow-2xl border-2 border-red-500 max-w-[80%] text-center transform scale-110">
              <div class="text-xs text-red-400 font-bold mb-1 uppercase tracking-widest">大师嘲讽</div>
              <div class="text-lg font-bold leading-relaxed">{{ tauntMessage }}</div>
           </div>
        </div>
      </transition>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease, transform 0.5s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>
