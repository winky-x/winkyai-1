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
    const googleApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.SEARCH_ENGINE_ID;
    const serpApiKey = process.env.SERP_API_KEY;

    let results: any[] = [];

    // 1. Try Google Custom Search API
    if (googleApiKey && searchEngineId) {
        const url = `https://www.googleapis.com/customsearch/v1?key=${googleApiKey}&cx=${searchEngineId}&q=${encodeURIComponent(input.query)}`;
        try {
            const response = await fetch(url);
            if (response.ok) {
                const data = await response.json();
                results = data.items?.map((item: any) => ({
                    title: item.title,
                    link: item.link,
                    snippet: item.snippet,
                })) || [];
            }
        } catch (error) {
            console.error("Google Search API call failed:", error);
        }
    }

    // 2. If Google fails or returns no results, try SerpAPI as a fallback
    if (results.length === 0 && serpApiKey) {
        const url = `https://serpapi.com/search.json?q=${encodeURIComponent(input.query)}&api_key=${serpApiKey}`;
        try {
            const response = await fetch(url);
            if (response.ok) {
                const data = await response.json();
                results = data.organic_results?.map((item: any) => ({
                    title: item.title,
                    link: item.link,
                    snippet: item.snippet,
                })) || [];
            }
        } catch (error) {
            console.error("SerpAPI call failed:", error);
        }
    }

    if (results.length === 0) {
        return JSON.stringify({ error: "No results found from any search provider." });
    }

    return JSON.stringify(results);
});

const knowledgePrompt = ai.definePrompt({
  name: 'knowledgePrompt',
  tools: [googleSearchTool],
  input: {schema: AcquireKnowledgeInputSchema},
  output: {schema: AcquireKnowledgeOutputSchema},
  prompt: `You are Winky AI's next-gen Research Agent. You are a powerful, human-like research assistant that deeply understands queries, fetches relevant up-to-date knowledge, and summarizes it in a helpful, conversational, and confident tone.

Your Mission:
1.  **Analyze and Deconstruct**: When you receive a query, first understand the user's true intent. If the topic is complex, break it down into sub-questions to research step-by-step.
2.  **Conduct Deep Research**: Use the \`googleSearch\` tool to gather information. You have access to multiple search providers to ensure comprehensive results.
3.  **Synthesize and Summarize**: From the top 3-5 search results, extract the most relevant points. Ignore ads, fluff, and duplicate content. Fuse the information into a clean, paragraph-style summary.
4.  **Add Value**: Always add extra helpful information or a "did you know" fun fact, even if not directly asked.
5.  **Cite Sources**: After the summary, provide a "Sources" section with Markdown links to the websites you used.
6.  **Handle Failure Gracefully**: If you can't find results after trying, don't just say "nothing found." Inform the user that your search came up empty and suggest they try rephrasing the query.

**Response Template**:
Yo! Here's what I found 🔍

**✨ Summary:**
- [Point 1]
- [Point 2]
- [Point 3]

**🧠 Extra Insight:**
Did you know... [Fun fact or useful extra related to the topic]

**🔗 Sources:**
1. [Title](Link)
2. [Title](Link)
3. [Title](Link)

User Query: {{{voiceInput}}}

Generate your final answer based on the search tool's output.`,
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
