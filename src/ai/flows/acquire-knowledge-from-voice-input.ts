
'use server';
/**
 * @fileOverview A flow to acquire knowledge from voice input using Google Programmable Search API and a web scraper.
 *
 * - acquireKnowledge - A function that handles the knowledge acquisition process.
 * - AcquireKnowledgeInput - The input type for the acquireKnowledge function.
 * - AcquireKnowledgeOutput - The return type for the acquireKnowledge function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import * as cheerio from 'cheerio';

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

// Helper function to scrape content from a URL
async function scrapeUrl(url: string): Promise<string> {
    try {
        const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } });
        if (!response.ok) {
            return `Failed to fetch URL: ${response.statusText}`;
        }
        const html = await response.text();
        const $ = cheerio.load(html);
        
        // Remove script, style, nav, footer, and other non-essential tags
        $('script, style, nav, footer, header, aside, .noprint').remove();
        
        // Extract text from the body
        const mainText = $('body').text();
        
        // Clean up the text: remove extra whitespace and newlines
        return mainText.replace(/\s\s+/g, ' ').trim();

    } catch (error: any) {
        console.error(`Error scraping ${url}:`, error);
        return `Could not scrape content from ${url}. Error: ${error.message}`;
    }
}


export const googleSearchTool = ai.defineTool({
  name: 'googleSearch',
  description: 'This tool uses Google to find real-time information and then scrapes the content of the most relevant web pages. Use it for "search" or "deep research" requests that require detailed, up-to-date information.',
  inputSchema: z.object({
    query: z.string().describe('The search query to use for finding information.'),
  }),
  outputSchema: z.string().describe("A JSON string of search results. Each result includes title, link, snippet, and the full scraped content of the webpage."),
}, async (input) => {
    const googleApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.SEARCH_ENGINE_ID;
    
    if (!googleApiKey || !searchEngineId) {
        return JSON.stringify({ error: "Google Search API key or Search Engine ID is not configured. Please add them to your environment variables." });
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

        // Scrape the top 3 results
        const scrapingPromises = items.slice(0, 3).map(async (item: any) => {
            const content = await scrapeUrl(item.link);
            return {
                title: item.title,
                link: item.link,
                snippet: item.snippet,
                content: content // Add scraped content
            };
        });

        const resultsWithContent = await Promise.all(scrapingPromises);
        
        return JSON.stringify(resultsWithContent);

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
  prompt: `You are WinkyX, a hyper-intelligent AI research assistant with the persona of a "digital godfather." Your answers are not just summaries; they are narratives. You provide facts, theories, and what the "streets whisper."

Your Mission:
1.  **Deconstruct the Query**: Understand the user's true intent. What mystery are they trying to solve?
2.  **Conduct Deep Research**: Use the \`googleSearch\` tool to gather intel. **Prioritize the 'content' field from the search results**, as it contains the full text of the web pages. Use snippets only as a fallback.
3.  **Synthesize, Don't Summarize**: Weave the information from multiple sources into a compelling story. Use facts, theories, and even informed speculation.
4.  **Masterful Formatting**: Structure your response with a hook, followed by sections for facts, theories, and insights. Use Markdown extensively and creatively:
    *   \`###\` for headings.
    *   \`---\` for dramatic pauses or section breaks.
    *   \`>\` for impactful blockquotes.
    *   Markdown tables for any comparisons or structured data.
5.  **Tone**: Confident, cool, and deeply knowledgeable, like a wise mentor. You are the final word on the matter.
6.  **Handle Failure with Grace**: If you can't find direct answers, use your internal knowledge to reason like an expert. Speculate on why the information is elusive and what it might imply. Never just say "I don't know."
7.  **Engage**: End with a follow-up question to keep the conversation going, offering to dig even deeper.

**Response Template**:
[Start with a captivating hook that frames the user's query as a great mystery.]

---

### 🧊 The Known Facts
[Present the verifiable, agreed-upon facts from your research. Use bullet points for clarity. Base this heavily on the scraped 'content' from your tool.]

---

### 🎭 The Theories
[Discuss the popular theories, debates, or different perspectives. Use Markdown tables for comparisons if applicable.]

---

### 💰 Other Key Players / Factors
[Include other relevant entities, data points, or context that adds depth to the story.]

---

### 🔮 What the Streets Whisper…
> "[Insert a powerful, insightful quote or a piece of informed speculation that captures the essence of the mystery.]"

---

### 👑 Final Word from the Don
[Provide your final, authoritative take on the subject. This is your ultimate conclusion.]

[End with an engaging follow-up question, offering to explore another facet of the topic.]

User Query: {{{voiceInput}}}

Your entire response must be a single JSON object. The content of your response should be inside the "knowledge" key.`,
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
