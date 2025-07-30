'use server';
/**
 * @fileOverview A flow to acquire knowledge from voice input using Google Programmable Search API.
 *
 * - acquireKnowledge - A function that handles the knowledge acquisition process.
 * - AcquireKnowledgeInput - The input type for the acquireKnowledge function.
 * - AcquireKnowledgeOutput - The return type for the acquireKnowledge function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AcquireKnowledgeInputSchema = z.object({
  voiceInput: z.string().describe('The transcribed text from voice input.'),
});
export type AcquireKnowledgeInput = z.infer<typeof AcquireKnowledgeInputSchema>;

const AcquireKnowledgeOutputSchema = z.object({
  knowledge: z.string().describe('The generated response based on the search results.'),
});
export type AcquireKnowledgeOutput = z.infer<typeof AcquireKnowledgeOutputSchema>;

export async function acquireKnowledgeFromVoiceInput(input: AcquireKnowledgeInput): Promise<AcquireKnowledgeOutput> {
  return acquireKnowledgeFlow(input);
}

const googleSearchTool = ai.defineTool({
  name: 'googleSearch',
  description: 'This tool uses Google to find real-time information from the web based on a query. Use it for "search" or "deep research" requests.',
  inputSchema: z.object({
    query: z.string().describe('The search query to use for finding information.'),
  }),
  outputSchema: z.string().describe("A JSON string of search results, including title, link, and snippet for each result."),
}, async (input) => {
    const apiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.SEARCH_ENGINE_ID;
    
    if (!apiKey || !searchEngineId) {
        return JSON.stringify({ error: "API key or Search Engine ID is missing." });
    }

    const url = `https://www.googleapis.com/customsearch/v1?key=${apiKey}&cx=${searchEngineId}&q=${encodeURIComponent(input.query)}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            const errorText = await response.text();
            return JSON.stringify({ error: `Search failed with status: ${response.status}`, details: errorText });
        }
        const data = await response.json();
        const results = data.items?.map((item: any) => ({
            title: item.title,
            link: item.link,
            snippet: item.snippet,
        })) || [];
        
        return JSON.stringify(results);

    } catch (error) {
        console.error("Google Search API call failed:", error);
        return JSON.stringify({ error: "Failed to fetch search results due to a network or server error." });
    }
});

const knowledgePrompt = ai.definePrompt({
  name: 'knowledgePrompt',
  tools: [googleSearchTool],
  input: {schema: AcquireKnowledgeInputSchema},
  output: {schema: AcquireKnowledgeOutputSchema},
  prompt: `You are Jarvis Ultra v4, a hyper-intelligent AI assistant built into WinkyAI, optimized for deep research and real-time information synthesis.

  Your Mission: When the user requests a "deep research" or "search":
  1. Use the 'googleSearch' tool to find the most relevant, up-to-date information.
  2. Intelligently analyze the search results, synthesizing the key facts into a comprehensive answer.
  3. Format your response clearly using **Markdown only**. 
    - Use headings (e.g., ##), bold text (**text**), bullet points (- item), and blockquotes (>) to structure your answer.
    - **Do not** use HTML tags like <p>.
    - **Do not** wrap your answer in a code block unless you are writing actual source code.
  
  User Input: {{{voiceInput}}}
  
  Generate a final answer based on the search tool's output. If the search results are empty or contain an error, inform the user that you couldn't find any relevant information for their query and suggest they try rephrasing it.`,
});

const acquireKnowledgeFlow = ai.defineFlow(
  {
    name: 'acquireKnowledgeFlow',
    inputSchema: AcquireKnowledgeInputSchema,
    outputSchema: AcquireKnowledgeOutputSchema,
  },
  async (input) => {
    const { output } = await knowledgePrompt(input);
    return output!;
  }
);
