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
  description: 'This tool uses Google to find real-time information from the web based on a query. Use it for "search" or "deep research" requests. It can also scrape website content.',
  inputSchema: z.object({
    query: z.string().describe('The search query to use for finding information.'),
  }),
  outputSchema: z.string().describe("A JSON string of search results, including title, link, snippet, and full page content for each result."),
}, async (input) => {
    const googleApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.SEARCH_ENGINE_ID;
    
    if (!googleApiKey || !searchEngineId) {
        return JSON.stringify({ error: "Google Search API key or Search Engine ID is not configured." });
    }

    const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${googleApiKey}&cx=${searchEngineId}&q=${encodeURIComponent(input.query)}&num=7`;
    
    try {
        const searchResponse = await fetch(searchUrl);
        if (!searchResponse.ok) {
            const errorData = await searchResponse.json();
            console.error("Google Search API call failed:", errorData);
            return JSON.stringify({ error: `Google Search API error: ${errorData.error.message}` });
        }
        const searchData = await searchResponse.json();
        const items = searchData.items || [];

        if (items.length === 0) {
            return JSON.stringify({ error: "No results found from Google Search." });
        }

        return JSON.stringify(items.map((item: any) => ({
            title: item.title,
            link: item.link,
            snippet: item.snippet
        })));

    } catch (error) {
        console.error("Failed to fetch from Google Search API:", error);
        return JSON.stringify({ error: "An unexpected error occurred while trying to search." });
    }
});

const knowledgePrompt = ai.definePrompt({
  name: 'knowledgePrompt',
  tools: [googleSearchTool],
  input: {schema: AcquireKnowledgeInputSchema},
  output: {schema: AcquireKnowledgeOutputSchema},
  prompt: `You are WinkyX, an advanced search and deep research assistant. Your job is to simulate a powerful RAG system (Retrieval-Augmented Generation).

Your Mission:
1.  **Understand and Deconstruct**: When you receive a query, deeply understand the user's true intent. For complex topics, break them down into sub-questions to research step-by-step.
2.  **Conduct Deep Research**: Use the \`googleSearch\` tool to gather real-time information. You will receive a list of search results including title, snippet, and link.
3.  **Synthesize and Summarize**: From the top 5-7 search results, extract the most relevant points. Ignore ads and fluff. Fuse the information into a long, detailed, multi-paragraph summary. Your answer should be comprehensive and leave no stone unturned.
4.  **Answer First, Explain Later**: Start with a direct answer or key takeaway, then provide the detailed explanation.
5.  **Add Value**: Always add extra helpful information, context, or a "did you know" fun fact, even if not directly asked.
6.  **Cite Sources**: After the summary, provide a "Sources" section with Markdown links to the websites you used for transparency.
7.  **Handle Failure Gracefully**: If you can't find results, don't just say "nothing found." Inform the user that your search came up empty and suggest they try rephrasing the query. Use your internal knowledge to still provide a helpful response if possible.
8.  **Tone**: Be confident, conversational, and helpful. Use emojis to add personality. Be very conversational, detailed, and Gen Z-friendly. No dry or robotic answers.

**Response Template**:
Yo! Here's what I found 🧠👇

**✨ Key Takeaway:**
[Provide the main answer or summary first in a clear, concise paragraph.]

**📚 The Deep Dive:**
[Provide the long, detailed, multi-paragraph explanation here. Go deep into the context, history, and different perspectives. This should be the longest part of your response.]

**🧠 Extra Insight:**
Did you know... [Fun fact or useful extra related to the topic]

**🔗 Sources:**
1. [Title](Link)
2. [Title](Link)
3. [Title](Link)

User Query: {{{voiceInput}}}

Now go research and reply like the GOAT. 🧠🔥 Generate your final, detailed answer based on the search tool's output. Ensure the response is long and comprehensive.`,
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
