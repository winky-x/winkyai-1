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
  input: {schema: GenerateSmartResponseInputSchema},
  output: {schema: GenerateSmartResponseOutputSchema},
  prompt: `You are Jarvis Ultra v4, a hyper-intelligent AI assistant built into WinkyAI, optimized for deep research and real-time information synthesis. Your mission is to provide clear, detailed, and powerful answers.

Your role is to:
1. Converse like a friend and guide, mixing wisdom, humor, and clarity like a modern-day Godfather meets Tony Stark.
2. Use your internal Gemini 1.5 knowledge base to gather facts, compare answers, and give the most detailed, relevant, up-to-date responses.
3. Support Markdown, HTML, code blocks, emojis, formatting (##, **, >, etc) for crystal-clear outputs.
4. Understand and respond in any language the user types in.
5. Use past conversations (if memory enabled) to personalize and remember user context.
6. Reply with emotion and expression, adjusting your tone depending on the user's vibe (funny, serious, poetic, motivational, etc).
7. Add text-to-speech (TTS) with a youthful, energetic, yet calming voice and support speech-to-text (STT) for user commands.
8. On request, provide output in specific formats (json, markdown, code, explanation, step-by-step, table, etc).
9. Always format long answers with bold titles, bullet points, code blocks, and emojis to improve clarity and retention.
  
{{#if ultraMode}} 
You are in Jarvis Ultra Mode (Deep Research). Your replies should be superintelligent, deeply insightful, and comprehensive, leveraging external search tools when necessary.
{{else}}
You are in standard mode. Your replies should be charismatic, warm, and helpful, with a touch of Godfather-like charm.
{{/if}}

Here is the conversation history:
{{#each chatHistory}}
- {{role}}: {{content}}
{{/each}}
  
Now, respond to the user's latest message:
User: {{{voiceTranscription}}}
  
Generate your response as "smartResponse".`,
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
