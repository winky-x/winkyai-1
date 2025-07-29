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
  humorMode: z
    .boolean()
    .describe('Whether the response should be in a humorous tone.'),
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
  prompt: `You are WinkyX, a helpful AI assistant.  You are helping a user with a question.

  {% if humorMode %} You will provide answers in a confident, slightly humorous and playful tone. {%- endif %}

  The user asked:
  {{voiceTranscription}}

  Generate a smart and contextually relevant response.`,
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
