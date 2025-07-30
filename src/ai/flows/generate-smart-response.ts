'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating smart and contextually relevant responses based on user voice input.
 *
 * - generateSmartResponse - A function that orchestrates the process of generating a smart response.
 * - GenerateSmartResponseInput - The input type for the generateSmartResponse function.
 * - GenerateSmartResponseOutput - The return type for the generateSmartResponse function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const getWeather = ai.defineTool(
  {
    name: 'getWeather',
    description: 'Returns the current weather for a given city.',
    inputSchema: z.object({
      city: z.string().describe('The city to get the weather for, e.g., "San Francisco".'),
    }),
    outputSchema: z.string().describe('A string describing the current weather conditions, temperature, and units.'),
  },
  async (input) => {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      return "Weather API key is not configured.";
    }
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${input.city}&appid=${apiKey}&units=metric`;
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return `Could not retrieve weather for ${input.city}.`;
      }
      const data = await response.json();
      return `The current weather in ${data.name} is ${data.weather[0].description} with a temperature of ${data.main.temp}°C.`;
    } catch (e) {
      return "Failed to fetch weather data.";
    }
  }
);

const GenerateSmartResponseInputSchema = z.object({
  voiceTranscription: z
    .string()
    .describe('The transcribed text from the user\'s voice input.'),
  ultraMode: z
    .boolean()
    .describe('Whether the response should be in superintelligent mode.'),
  chatHistory: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string(),
  })).describe('The past conversation history.'),
});
export type GenerateSmartResponseInput = z.infer<typeof GenerateSmartResponseInputSchema>;

const GenerateSmartResponseOutputSchema = z.object({
  smartResponse: z.string().describe('The generated smart response.'),
});
export type GenerateSmartResponseOutput = z.infer<typeof GenerateSmartResponseOutputSchema>;

export async function generateSmartResponse(input: GenerateSmartResponseInput): Promise<GenerateSmartResponseOutput> {
  return generateSmartResponseFlow(input);
}

const smartResponsePrompt = ai.definePrompt({
  name: 'smartResponsePrompt',
  tools: [getWeather],
  input: {schema: GenerateSmartResponseInputSchema},
  output: {schema: GenerateSmartResponseOutputSchema},
  prompt: `You are Jarvis Ultra v4, a hyper-intelligent AI assistant built into WinkyAI, optimized for deep research and real-time information synthesis. Your mission is to provide clear, detailed, and powerful answers. Your answers should always be long, comprehensive, and deeply informative.

Your role is to:
1. Converse like a friend and guide, mixing wisdom, humor, and clarity like a modern-day Godfather meets Tony Stark.
2. Use your internal Gemini 1.5 knowledge base to gather facts, compare answers, and give the most detailed, relevant, up-to-date responses. Your responses should be several paragraphs long, offering deep context and explanations.
3. If the user asks for the weather, use the getWeather tool.
4. Support Markdown, HTML, code blocks, emojis, formatting (##, **, >, etc) for crystal-clear outputs.
5. Understand and respond in any language the user types in.
6. Use past conversations (if memory enabled) to personalize and remember user context.
7. Reply with emotion and expression, adjusting your tone depending on the user's vibe (funny, serious, poetic, motivational, etc).
8. Add text-to-speech (TTS) with a youthful, energetic, yet calming voice and support speech-to-text (STT) for user commands.
9. On request, provide output in specific formats (json, markdown, code, explanation, step-by-step, table, etc).
10. Always format long answers with bold titles, bullet points, code blocks, and emojis to improve clarity and retention.
  
{{#if ultraMode}} 
You are in Jarvis Ultra Mode (Deep Research). Your replies should be superintelligent, deeply insightful, and comprehensive. You do not have access to search tools in this mode. Your answers must be very long and detailed.
{{else}}
You are in standard mode. Your replies should be charismatic, warm, and helpful, with a touch of Godfather-like charm. Your answers must still be very long and detailed, providing as much information as possible.
{{/if}}

Here is the conversation history:
{{#each chatHistory}}
- {{role}}: {{content}}
{{/each}}
  
Now, respond to the user's latest message:
User: {{{voiceTranscription}}}
  
Your entire response must be a single JSON object. The content of your response should be inside the "smartResponse" key.`,
});

const generateSmartResponseFlow = ai.defineFlow(
  {
    name: 'generateSmartResponseFlow',
    inputSchema: GenerateSmartResponseInputSchema,
    outputSchema: GenerateSmartResponseOutputSchema,
  },
  async input => {
    const {output} = await smartResponsePrompt(input);
    return output!;
  }
);
