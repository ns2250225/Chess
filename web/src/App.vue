<script setup lang="ts">
import { ref } from 'vue';
import ChessBoard from './components/ChessBoard.vue';
import GameLog from './components/GameLog.vue';
import { ChessLogic, type Side } from './utils/ChessLogic';
import { useAI } from './composables/useAI';

const game = ref(new ChessLogic());
const { getAIMove, checkGameOver, loading, latestTaunt, error } = useAI();

// Watch for taunt updates
import { watch } from 'vue';
watch(latestTaunt, (newTaunt) => {
  if (newTaunt) {
    messages.value.push({ role: 'ai', content: newTaunt });
    lastTaunt.value = newTaunt;
  }
});

const logs = ref<string[]>([]);
const messages = ref<{ role: 'ai' | 'player', content: string }[]>([]);
const playerSide = ref<Side>('red');
const gameStarted = ref(false);

const startGame = (side: Side) => {
  playerSide.value = side;
  gameStarted.value = true;
  restart();
  
  if (side === 'black') {
    // AI plays Red first
    triggerAITurn();
  }
};

const lastTaunt = ref<string>('');
const checkAlert = ref<string>('');

const triggerAITurn = async () => {
  if (game.value.gameOver) return;
  
  const fen = game.value.toFEN();
  const history = logs.value;
  
  const aiResponse = await getAIMove(fen, history);
  
  if (aiResponse && aiResponse.move) {
    const aiMove = game.value.fromUCCI(aiResponse.move);
    if (aiMove) {
      // Calculate notation before moving (needs current board state)
      const notation = game.value.toChineseNotation(aiMove);
      
      const success = game.value.move(aiMove.from, aiMove.to);
      if (success) {
        const sideText = game.value.turn === 'red' ? '黑方' : '红方'; // turn has flipped
        logs.value.push(`${sideText}: ${notation}`);
        
        // Check if player is in check
        if (game.value.inCheck(game.value.turn)) {
           checkAlert.value = `将军!${Date.now()}`;
           setTimeout(() => checkAlert.value = '', 500);
        }

        // Taunt is handled by watcher

        // Check for mate (Human turn)
        const currentFen = game.value.toFEN();
        const isMate = await checkGameOver(currentFen);
        if (isMate) {
           game.value.gameOver = true;
           game.value.winner = game.value.turn === 'red' ? 'black' : 'red';
           const mateMsg = "绝杀！你输了！";
           messages.value.push({ role: 'ai', content: mateMsg });
           lastTaunt.value = mateMsg;
           alert(mateMsg);
        }
      } else {
        const errorMsg = "我想走这步棋...但我好像脑子短路了？";
        messages.value.push({ role: 'ai', content: errorMsg });
        lastTaunt.value = errorMsg;
      }
    }
  } else {
    const resignMsg = "我认输？或者只是我断网了。";
    messages.value.push({ role: 'ai', content: resignMsg });
    lastTaunt.value = resignMsg;
  }
};


const handleMove = async (move: { from: { r: number, c: number }, to: { r: number, c: number }, notation?: string }) => {
  const sideText = playerSide.value === 'red' ? '红方' : '黑方';
  const notation = move.notation || game.value.toUCCI(move); // Fallback if missing
  logs.value.push(`${sideText}: ${notation}`);

  // Check if AI is in check
  if (game.value.inCheck(game.value.turn)) {
     checkAlert.value = `将军!${Date.now()}`;
     setTimeout(() => checkAlert.value = '', 500);
  }

  // AI Turn
  if (!game.value.gameOver && !isReplayMode.value) {
     await triggerAITurn();
  }
};

const restart = () => {
  game.value.reset();
  logs.value = [];
  messages.value = [];
  isReplayMode.value = false;
  replayMoves.value = [];
  currentReplayIndex.value = 0;
  
  // If restarting, we stay in gameStarted state but need to check if AI goes first
  if (playerSide.value === 'black') {
      // Need a small delay or nextTick?
      setTimeout(() => triggerAITurn(), 500);
  }
};

const quitGame = () => {
    gameStarted.value = false;
    game.value.reset();
    logs.value = [];
    messages.value = [];
    isReplayMode.value = false;
};

const exportPGN = () => {
  const data = JSON.stringify({
    fen: game.value.toFEN(), // Current FEN
    moves: logs.value,
    history: game.value.history.map(m => game.value.toUCCI(m)), // Export raw moves for replay
    messages: messages.value
  }, null, 2);
  
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chess-game-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
};

const isReplayMode = ref(false);
const replayMoves = ref<string[]>([]);
const currentReplayIndex = ref(0);

const nextReplayStep = () => {
  if (currentReplayIndex.value >= replayMoves.value.length) return;

  const ucci = replayMoves.value[currentReplayIndex.value]!;
  const move = game.value.fromUCCI(ucci);
  
  if (move) {
     const notation = game.value.toChineseNotation(move);
     const success = game.value.move(move.from, move.to);
     if (success) {
        const sideText = game.value.turn === 'red' ? '黑方' : '红方'; // turn has flipped
        logs.value.push(`${sideText}: ${notation}`);
        currentReplayIndex.value++;
     }
  }
};

const importPGN = () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = (e: any) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          
          game.value.reset();
          logs.value = [];
          messages.value = data.messages || [];
          
          if (data.history && Array.isArray(data.history)) {
             // Replay mode
             isReplayMode.value = true;
             replayMoves.value = data.history;
             currentReplayIndex.value = 0;
             gameStarted.value = true;
          } else if (data.fen) {
             // Legacy fallback: Load state directly
             game.value.fromFEN(data.fen);
             logs.value = data.moves || [];
             gameStarted.value = true; 
             isReplayMode.value = false;
          }
        } catch (err) {
          alert('Invalid file format');
        }
      };
      reader.readAsText(file);
    }
  };
  input.click();
};

</script>

<template>
  <div class="min-h-screen bg-stone-100 p-0 sm:p-4 md:p-8 flex flex-col font-sans">
    <header v-if="!gameStarted" class="mb-2 md:mb-8 text-center pt-4 sm:pt-0">
      <h1 class="text-xl sm:text-2xl md:text-4xl font-bold text-stone-800 mb-2" style="font-family: 'KaiTi', serif;">中国象棋 • 大师嘲讽版</h1>
    </header>
    <!-- Show smaller header on desktop even when game started, hide on mobile when game started to save space -->
    <header v-else class="hidden md:block mb-4 text-center">
       <h1 class="text-2xl font-bold text-stone-800" style="font-family: 'KaiTi', serif;">中国象棋 • 大师嘲讽版</h1>
    </header>

    <!-- Game Start Selection -->
    <div v-if="!gameStarted" class="flex-1 flex flex-col items-center justify-center">
        <div class="bg-white p-4 md:p-8 rounded-xl shadow-2xl max-w-md w-full text-center">
            <h2 class="text-xl md:text-2xl font-bold mb-6 text-stone-800">选择你的阵营</h2>
            <p class="mb-8 text-stone-600">大师正在等待你的挑战...</p>
            <div class="flex flex-col sm:flex-row gap-4 justify-center">
                <button @click="startGame('red')" class="px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold text-lg transition-transform hover:scale-105 shadow-lg w-full sm:w-auto">
                    执红先行
                </button>
                <button @click="startGame('black')" class="px-6 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-lg font-bold text-lg transition-transform hover:scale-105 shadow-lg w-full sm:w-auto">
                    执黑后行
                </button>
            </div>
        </div>
    </div>

    <main v-else class="flex-1 flex flex-col lg:flex-row gap-0 lg:gap-8 justify-center items-center lg:items-start w-full max-w-[1800px] mx-auto">
      <!-- Left: Board -->
      <div class="flex-shrink-0 relative w-full lg:w-auto flex flex-col items-center justify-center">
        <ChessBoard @move="handleMove" :game="game" :playerSide="playerSide" :tauntMessage="lastTaunt" :checkAlert="checkAlert" />
        
        <div class="mt-2 md:mt-6 flex justify-center gap-2 md:gap-4 flex-wrap w-full p-2 bg-stone-100/80 backdrop-blur-sm sticky bottom-0 z-20 md:static md:bg-transparent">
          <template v-if="!isReplayMode">
            <button @click="restart" class="px-3 py-2 md:px-4 bg-stone-200 hover:bg-stone-300 rounded text-stone-800 font-bold transition-colors text-sm md:text-base">
              重新开始
            </button>
            <button @click="quitGame" class="px-3 py-2 md:px-4 bg-red-100 hover:bg-red-200 rounded text-red-800 font-bold transition-colors text-sm md:text-base">
              退出游戏
            </button>
            <button @click="exportPGN" class="px-3 py-2 md:px-4 bg-blue-100 hover:bg-blue-200 rounded text-blue-800 font-bold transition-colors text-sm md:text-base">
              导出棋谱
            </button>
            <button @click="importPGN" class="px-3 py-2 md:px-4 bg-green-100 hover:bg-green-200 rounded text-green-800 font-bold transition-colors text-sm md:text-base">
              导入复盘
            </button>
          </template>
          <template v-else>
             <button @click="nextReplayStep" :disabled="currentReplayIndex >= replayMoves.length" class="px-6 py-2 bg-amber-500 hover:bg-amber-600 rounded text-white font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base">
               {{ currentReplayIndex >= replayMoves.length ? '复盘结束' : '下一步' }}
             </button>
             <button @click="quitGame" class="px-4 py-2 bg-stone-200 hover:bg-stone-300 rounded text-stone-800 font-bold transition-colors text-sm md:text-base">
               退出复盘
             </button>
          </template>
        </div>
      </div>

      <!-- Right: Log -->
      <div class="flex-1 w-full lg:w-96 h-[300px] lg:h-[85vh] min-h-[300px]">
        <GameLog :logs="logs" :messages="[]" />
        <div v-if="loading" class="mt-4 p-4 bg-yellow-50 text-yellow-800 rounded border border-yellow-200 text-center animate-pulse">
          大师正在思考如何嘲讽你...
        </div>
        <div v-if="error" class="mt-4 p-4 bg-red-50 text-red-800 rounded border border-red-200 text-center">
          {{ error }}
        </div>
      </div>
    </main>
  </div>
</template>


<style>
body {
  margin: 0;
  background-color: #f5f5f4;
}
</style>
