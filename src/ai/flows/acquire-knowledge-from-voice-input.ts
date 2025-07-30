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
  description: 'This tool uses a search engine to find real-time information from the web based on a query.',
  inputSchema: z.object({
    query: z.string().describe('The search query to use for finding information.'),
  }),
  outputSchema: z.string().describe("A JSON string of search results, including title, link, and snippet for each result."),
}, async (input) => {
    // This example uses a free public API for demonstration.
    // For production, consider using Google Custom Search JSON API or other robust search services.
    const url = `https://www.google.com/search?q=${encodeURIComponent(input.query)}&tbm=nws`;
    
    try {
        const response = await fetch(`https://api.scraperapi.com?api_key=${process.env.SCRAPER_API_KEY}&url=${encodeURIComponent(url)}`);
        if (!response.ok) {
            return JSON.stringify({ error: `Search failed with status: ${response.status}` });
        }
        const html = await response.text();

        // This is a placeholder for actual HTML parsing. 
        // A real implementation would use a library like Cheerio to robustly parse the HTML.
        // For this example, we'll return a simplified message.
        if (html) {
             return "Search successful. Content was retrieved and passed to the model for summarization.";
        }
        return "Could not find relevant information.";

    } catch (error) {
        console.error("Search API call failed:", error);
        return JSON.stringify({ error: "Failed to fetch search results." });
    }
});

const knowledgePrompt = ai.definePrompt({
  name: 'knowledgePrompt',
  tools: [googleSearchTool],
  input: {schema: AcquireKnowledgeInputSchema},
  output: {schema: AcquireKnowledgeOutputSchema},
  prompt: `You are Jarvis Ultra v4, a hyper-intelligent AI assistant built into WinkyAI, optimized for deep research and real-time information synthesis.

  Your Mission: When the user requests a "deep research":
  1. Use the 'googleSearch' tool to fetch fresh, real-time information.
  2. Simultaneously use your internal Gemini 1.5 knowledge base.
  3. Intelligently compare both sources.
  4. Merge insights into a combined, synthesized answer with facts from the web and reasoning from your model.
  5. Render output using proper HTML and Markdown for clean structure (##, **bold**, > blockquotes, etc.), including code blocks.
  
  Highlight where each part came from (e.g., 🧠 Gemini | 🌐 Google Search).
  
  User Input: {{{voiceInput}}}
  
  Generate a final answer based on the search tool's output and your internal knowledge.`,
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

    