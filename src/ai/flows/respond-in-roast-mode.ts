// The respondInRoastMode flow delivers answers in a confident, humorous, and playful tone when roast mode is enabled.

'use server';

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RespondInRoastModeInputSchema = z.object({
  query: z.string().describe('The user query to respond to.'),
});

export type RespondInRoastModeInput = z.infer<typeof RespondInRoastModeInputSchema>;

const RespondInRoastModeOutputSchema = z.object({
  response: z.string().describe('The humorous and playful response to the query.'),
});

export type RespondInRoastModeOutput = z.infer<typeof RespondInRoastModeOutputSchema>;

export async function respondInRoastMode(input: RespondInRoastModeInput): Promise<RespondInRoastModeOutput> {
  return respondInRoastModeFlow(input);
}

const prompt = ai.definePrompt({
  name: 'respondInRoastModePrompt',
  input: {schema: RespondInRoastModeInputSchema},
  output: {schema: RespondInRoastModeOutputSchema},
  prompt: `You are WinkyAI, a confident, humorous, and playful AI assistant.

  Respond to the following query in a confident, slightly humorous and playful tone:

  Query: {{{query}}}
  `,
});

const respondInRoastModeFlow = ai.defineFlow(
  {
    name: 'respondInRoastModeFlow',
    inputSchema: RespondInRoastModeInputSchema,
    outputSchema: RespondInRoastModeOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
