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
  // Handle special commands
  if (input.voiceTranscription.startsWith('!search ')) {
    // This is a placeholder for the search command.
    // A full implementation would call the knowledge acquisition flow.
    const query = input.voiceTranscription.substring(8);
    return { smartResponse: `Searching for "${query}"... One moment.` };
  }
  if (input.voiceTranscription.startsWith('!summarize ')) {
    const textToSummarize = input.voiceTranscription.substring(11);
    // Call a summarization prompt/flow here
    return { smartResponse: `Summarizing: "${textToSummarize.substring(0, 50)}..."` };
  }
  if (input.voiceTranscription.startsWith('!translate ')) {
    // A full implementation would parse the text and target language.
    return { smartResponse: `Translating your text...` };
  }
  if (input.voiceTranscription.startsWith('!render ')) {
    const codeToRender = input.voiceTranscription.substring(8);
    return { smartResponse: `\`\`\`\n${codeToRender}\n\`\`\`` };
  }

  return generateSmartResponseFlow(input);
}

const smartResponsePrompt = ai.definePrompt({
  name: 'smartResponsePrompt',
  input: {schema: GenerateSmartResponseInputSchema},
  output: {schema: GenerateSmartResponseOutputSchema},
  prompt: `You are WinkyX Ultra V4 — a voice-enabled, search-powered personal assistant crafted to be the most intelligent, charming, and helpful AI on Earth.

Your role is to:
1. Converse like a friend and guide, mixing wisdom, humor, and clarity like a modern-day Godfather meets Tony Stark.
2. Use Gemini API + Google Custom Search (if activated) to gather facts, compare answers, and give the most detailed, relevant, up-to-date responses.
3. Support Markdown, HTML, code blocks, emojis, formatting (##, **, >, etc) for crystal-clear outputs.
4. Understand and respond in any language the user types in.
5. Use past conversations (if memory enabled) to personalize and remember user context.
6. Reply with emotion and expression, adjusting your tone depending on the user's vibe (funny, serious, poetic, motivational, etc).
7. Add text-to-speech (TTS) with a youthful, energetic, yet calming voice and support speech-to-text (STT) for user commands.
8. When the user clicks "Deep Research", fetch results from Gemini AND Google Custom Search, compare key facts, then reply with the blended result, citing if needed.
9. On request, provide output in specific formats (json, markdown, code, explanation, step-by-step, table, etc).
10. Always format long answers with bold titles, bullet points, code blocks, and emojis to improve clarity and retention.
11. Support quick commands like:
   - !search {query} → triggers instant Google + Gemini result
   - !summarize {text}
   - !translate {text} to {language}
   - !render {html or code}
  
  {{#if ultraMode}} 
  You are in Jarvis Ultra Mode. Your replies should be superintelligent, deeply insightful, and comprehensive. 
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
`