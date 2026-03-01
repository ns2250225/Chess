import { ref } from 'vue';

// Local Engine Worker
const engineWorker = new Worker(new URL('../engine/engine.worker.ts', import.meta.url), { type: 'module' });

const API_KEY = "sk-ye66pmHvetYOCYCIBc9eD07683734e959aBd51AaBc87F9Ca";
const BASE_URL = "https://api.laozhang.ai/v1";
const MODEL = "gpt-4o-mini-2024-07-18";

export function useAI() {
  const loading = ref(false);
  const tauntLoading = ref(false);
  const error = ref<string | null>(null);
  const latestTaunt = ref<string>('');

  const fetchTaunt = async (fen: string, move: string) => {
      tauntLoading.value = true;
      try {
        const messages = [
            { 
              role: "system", 
              content: `你是一个中国象棋大师级AI。
              对手刚刚下了一步棋，现在的局势是FEN: ${fen}。
              而你（AI）即将回应的招法是: ${move}。
              
              请生成一句**简短毒辣**的嘲讽（15字以内）。
              风格要求：一针见血、阴阳怪气、极度自信。
              ` 
            },
            { role: "user", content: "给我一句嘲讽。" }
          ];

          const response = await fetch(`${BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
              model: MODEL,
              messages: messages,
            })
          });

          if (response.ok) {
             const data = await response.json();
             latestTaunt.value = data.choices[0].message.content.trim();
          }
      } catch (err) {
          console.warn("Taunt generation failed", err);
      } finally {
          tauntLoading.value = false;
      }
  };

  const getAIMove = async (fen: string, _history: string[]) => {
    loading.value = true;
    error.value = null;
    latestTaunt.value = ''; // Reset taunt

    try {
      // Step 1: Get Move from Local Engine (Fast & Free)
      const engineMove = await new Promise<string | null>((resolve) => {
        engineWorker.onmessage = (e) => {
           resolve(e.data.move);
        };
        engineWorker.postMessage({ type: 'go', fen, depth: 3 });
      });

      if (!engineMove) {
        throw new Error("Engine failed to find a move");
      }
      
      loading.value = false; // Move is ready!

      // Step 2: Get Taunt from API (Background)
      fetchTaunt(fen, engineMove);

      return {
        move: engineMove
      };

    } catch (e: any) {
      loading.value = false;
      error.value = e.message;
      console.error("AI Error:", e);
      return null;
    }
  };

  const checkGameOver = async (fen: string) => {
    return new Promise<boolean>((resolve) => {
      engineWorker.onmessage = (e) => {
        if (e.data.type === 'check') {
          resolve(e.data.isMate);
        }
      };
      engineWorker.postMessage({ type: 'check', fen });
    });
  };

  return {
    getAIMove,
    checkGameOver,
    loading,
    tauntLoading,
    error,
    latestTaunt
  };
}
