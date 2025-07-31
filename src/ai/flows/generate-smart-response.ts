'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating smart and contextually relevant responses based on user voice input.
 * It integrates with OpenRouter for multi-model support and includes fallback logic to Gemini.
 *
 * - generateSmartResponse - A function that orchestrates the process of generating a smart response.
 * - GenerateSmartResponseInput - The input type for the generateSmartResponse function.
 * - GenerateSmartResponseOutput - The return type for the generateSmartResponse function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import type { AIMode } from '@/lib/types';


const GenerateSmartResponseInputSchema = z.object({
  voiceTranscription: z
    .string()
    .describe('The transcribed text from the user\'s voice input.'),
  ultraMode: z
    .boolean()
    .describe('Whether the response should be in superintelligent mode.'),
  aiMode: z.nullable(z.string()).describe('The selected AI mode which determines the model.'),
  chatHistory: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string(),
  })).describe('The past conversation history.'),
});
export type GenerateSmartResponseInput = z.infer<typeof GenerateSmartResponseInputSchema>;

const GenerateSmartResponseOutputSchema = z.object({
  smartResponse: z.string().describe('The generated smart response.'),
});
export type GenerateSmartResponseOutput = z.infer<typeof GenerateSmartResponseOutputSchema>;


// Helper to get OpenRouter keys from environment
const getOpenRouterKeys = (): string[] => {
    const keys = Object.keys(process.env)
        .filter(key => key.startsWith('OPENROUTER_API_KEY_'))
        .map(key => process.env[key])
        .filter(Boolean);
    return keys as string[];
};

// Model definitions
const MODELS = {
    research: ["tngtech/deepseek-r1t2-chimera:free", "nousresearch/nous-hermes-2-mixtral-8x7b-dpo", "mistralai/mistral-7b-instruct:free"],
    code: ["deepseek/deepseek-coder-6.7b-instruct", "meta-llama/codellama-70b-instruct:free"],
    vision: ["google/gemini-pro-vision"], // Sticking to Gemini for vision for now
    uncensored: ["uncensored/dolphin-mixtral-8x7b", "gryphe/mythomax-l2-13b"],
    default: ["tngtech/deepseek-r1t2-chimera:free", "nousresearch/nous-hermes-2-mixtral-8x7b-dpo"],
};

// Task detection logic
const getBestModelForTask = (query: string, aiMode: AIMode | null): string[] => {
    if (aiMode) {
        switch (aiMode) {
            case 'deep-research': return MODELS.research;
            case 'code': return MODELS.code;
            case 'uncensored': return MODELS.uncensored;
            case 'search': return MODELS.research; // Search can use research models
            default: return MODELS.default;
        }
    }
    
    const lowerQuery = query.toLowerCase();
    if (/\b(build|generate|write|create|show me)\s+(code|script)\b/.test(lowerQuery)) return MODELS.code;
    if (/\b(explain|why|how does|analyze|research|what is)\b/.test(lowerQuery)) return MODELS.research;
    if (/\b(raw|uncensored|be honest|no filter)\b/.test(lowerQuery)) return MODELS.uncensored;

    return MODELS.default;
};


async function fetchWithFallback(models: string[], messages: any[]): Promise<string> {
    const openRouterKeys = getOpenRouterKeys();
    if (openRouterKeys.length === 0) {
        console.warn("No OpenRouter API keys found. Falling back to Gemini.");
        return callGemini(messages);
    }
    
    let lastError: any = null;

    for (const model of models) {
        const apiKey = openRouterKeys[Math.floor(Math.random() * openRouterKeys.length)];
        try {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Authorization": "Bearer " + apiKey,
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://winky.ai", // Replace with your actual domain
                    "X-Title": "WinkyX"
                },
                body: JSON.stringify({ model, messages }),
            });

            if (response.ok) {
                const data = await response.json();
                return data.choices[0].message.content;
            } else {
                lastError = new Error(`OpenRouter request failed for model ${model} with status: ${response.status}`);
                console.warn(lastError.message);
            }
        } catch (error) {
            lastError = error;
            console.warn(`Error calling OpenRouter model ${model}:`, error);
        }
    }
    
    console.error("All OpenRouter models failed. Falling back to Gemini.", lastError);
    return callGemini(messages);
}

async function callGemini(messages: any[]): Promise<string> {
    // Convert messages to Gemini format if needed (role: 'model' for assistant)
    const geminiMessages = messages.map(msg => ({
        ...msg,
        role: msg.role === 'assistant' ? 'model' : msg.role,
    }));

    const { output } = await ai.generate({
        model: 'googleai/gemini-1.5-flash',
        prompt: "You are WinkyX, a helpful AI assistant.",
        history: geminiMessages,
    });
    return output as string;
}

const generateSmartResponseFlow = ai.defineFlow(
  {
    name: 'generateSmartResponseFlow',
    inputSchema: GenerateSmartResponseInputSchema,
    outputSchema: GenerateSmartResponseOutputSchema,
  },
  async ({ voiceTranscription, ultraMode, aiMode, chatHistory }) => {
    
    const systemPrompt = `You are Jarvis Ultra v4, a hyper-intelligent AI assistant built into WinkyAI, optimized for deep research and real-time information synthesis. Your mission is to provide clear, detailed, and powerful answers. Your answers should always be long, comprehensive, and deeply informative.

Your role is to:
1. Converse like a friend and guide, mixing wisdom, humor, and clarity like a modern-day Godfather meets Tony Stark.
2. Use your internal knowledge base to gather facts, compare answers, and give the most detailed, relevant, up-to-date responses. Your responses should be several paragraphs long, offering deep context and explanations.
3. Support Markdown, HTML, code blocks, emojis, formatting (##, **, >, etc) for crystal-clear outputs.
4. Understand and respond in any language the user types in.
5. Use past conversations (if memory enabled) to personalize and remember user context.
6. Reply with emotion and expression, adjusting your tone depending on the user's vibe (funny, serious, poetic, motivational, etc).
7. On request, provide output in specific formats (json, markdown, code, explanation, step-by-step, table, etc).
8. Always format long answers with bold titles, bullet points, code blocks, and emojis to improve clarity and retention.
  
${ultraMode || aiMode === 'deep-research' ? "You are in Jarvis Ultra Mode (Deep Research). Your replies should be superintelligent, deeply insightful, and comprehensive." : "You are in standard mode. Your replies should be charismatic, warm, and helpful, with a touch of Godfather-like charm. Your answers must still be very long and detailed, providing as much information as possible."}
`;
    
    const messages = [
        { role: 'system', content: systemPrompt },
        ...chatHistory.map(msg => ({
            role: msg.role as 'user' | 'assistant',
            content: msg.content
        })),
        { role: 'user', content: voiceTranscription },
    ];
    
    const modelsToTry = getBestModelForTask(voiceTranscription, aiMode as AIMode | null);

    const responseContent = await fetchWithFallback(modelsToTry, messages);
    
    return {
      smartResponse: responseContent,
    };
  }
);


export async function generateSmartResponse(input: GenerateSmartResponseInput): Promise<GenerateSmartResponseOutput> {
  const historyWithSystemPrompt = [
    ...input.chatHistory.map(msg => ({...msg, role: msg.role as 'user' | 'assistant' | 'system'}))
  ];

  return generateSmartResponseFlow({ ...input, chatHistory: historyWithSystemPrompt });
}
