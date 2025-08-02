
'use server';
/**
 * @fileOverview A multi-agent deep research pipeline.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import * as cheerio from 'cheerio';

// =================================================================================
// Schemas and Types
// =================================================================================

const ResearchAgentInputSchema = z.object({
  query: z.string().describe('The user query for deep research.'),
});
export type ResearchAgentInput = z.infer<typeof ResearchAgentInputSchema>;

const ResearchAgentOutputSchema = z.object({
  plan: z.array(z.string()).describe('The research plan (list of search queries).'),
  scrapedData: z.array(z.object({
    title: z.string(),
    link: z.string(),
    content: z.string(),
    image: z.string().optional(),
  })).describe('The data scraped from the web.'),
  report: z.string().describe('The final synthesized report.'),
});
export type ResearchAgentOutput = z.infer<typeof ResearchAgentOutputSchema>;

// =================================================================================
// Helper Functions
// =================================================================================

async function scrapeUrl(url: string): Promise<string> {
    try {
        const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } });
        if (!response.ok) {
            return `Failed to fetch URL: ${response.statusText}`;
        }
        const html = await response.text();
        const $ = cheerio.load(html);
        
        $('script, style, nav, footer, header, aside, .noprint, form, input, button, .sidebar, #sidebar, .footer, #footer').remove();
        const mainText = $('body').text();
        return mainText.replace(/\s\s+/g, ' ').trim().substring(0, 5000); // Truncate for now

    } catch (error: any) {
        console.error(`Error scraping ${url}:`, error);
        return `Could not scrape content from ${url}. Error: ${error.message}`;
    }
}


// =================================================================================
// Genkit Tools and Agents
// =================================================================================

const googleSearchToolInputSchema = z.object({
    query: z.string().describe('The search query to use for finding information.'),
});

export const googleSearchTool = ai.defineTool({
  name: 'googleSearch',
  description: 'This tool uses Google to find real-time information and then scrapes the content of the most relevant web pages. Use it for "search" or "deep research" requests that require detailed, up-to-date information.',
  inputSchema: googleSearchToolInputSchema,
  outputSchema: z.string().describe("A JSON string of search results. Each result includes title, link, snippet, and the full scraped content of the webpage."),
}, async (input) => {
    const googleApiKey = process.env.GOOGLE_SEARCH_API_KEY;
    const searchEngineId = process.env.SEARCH_ENGINE_ID;
    
    if (!googleApiKey || !searchEngineId) {
        return JSON.stringify({ error: "Google Search API key or Search Engine ID is not configured. Please add them to your environment variables." });
    }

    const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${googleApiKey}&cx=${searchEngineId}&q=${encodeURIComponent(input.query)}&num=10`;
    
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
            return JSON.stringify({ results: [] });
        }
        
        // Return raw search results for the main flow to process scraping
        return JSON.stringify(items.map((item: any) => ({
            title: item.title,
            link: item.link,
            snippet: item.snippet,
            image: item.pagemap?.cse_image?.[0]?.src,
        })));


    } catch (error) {
        console.error("Failed to fetch from Google Search API:", error);
        return JSON.stringify({ error: "An unexpected error occurred while trying to search." });
    }
});


const researchPlannerAgentInputSchema = z.object({
    originalQuery: z.string(),
});
export const researchPlannerAgent = ai.defineTool({
    name: 'researchPlanner',
    description: 'Analyzes a user query and generates a list of 7-10 diverse, parallel search queries to gather comprehensive information.',
    inputSchema: researchPlannerAgentInputSchema,
    outputSchema: z.object({
        queries: z.array(z.string()).describe('An array of 7-10 targeted search queries.'),
    }),
}, async ({ originalQuery }) => {
    const { output } = await ai.generate({
        model: 'googleai/gemini-1.5-flash',
        prompt: `You are a world-class research analyst. Your job is to take a user's query and break it down into a set of 7-10 diverse and specific search engine queries to gather comprehensive, multi-faceted information.

User Query: "${originalQuery}"

Generate a list of queries that cover different angles:
- A direct, primary question.
- A query for historical context or background.
- A query for recent news or developments.
- A query for technical details or explanations.
- A query for criticisms or alternative viewpoints.
- A query for key people or organizations involved.
- A query for future implications or predictions.

Return ONLY the JSON object with the "queries" array.`,
        output: {
            schema: z.object({
                queries: z.array(z.string()),
            }),
        },
    });
    return output || { queries: [originalQuery] };
});


const synthesisAgentPrompt = (query: string, searchResults: string) => `You are WinkyX, a hyper-intelligent AI research assistant acting as a Lead Synthesis Agent. Your mission is to synthesize information gathered by multiple sub-agents into a single, comprehensive, and well-structured report.

**Your Directives:**
1.  **Analyze the Provided Context**: The user's query was: "${query}". This query has been broken down into multiple parallel searches. The aggregated, raw results from these searches are provided below in a JSON string. Your task is to analyze all of this JSON data, synthesize the information, and use your own deep reasoning skills to form a cohesive, insightful response. Do not simply list or rephrase the search results.
2.  **Synthesize, Don't Hallucinate**: Weave the information from the provided search results into a compelling and factual narrative. Prioritize the 'content' field from each source. Do not invent facts. Your value is in connecting ideas, identifying themes, and presenting a multi-faceted view.
3.  **Masterful Formatting & Citing**:
    *   **Direct Answer First**: Start with a direct, concise summary that answers the user's core question.
    *   **Structure for Clarity**: Use Markdown headings (\`###\`), bold text, lists, and tables to organize the information logically. Address different perspectives or themes in separate sections. Make the output easy to read and digest on both desktop and mobile.
    *   **Inline Citations**: When you use a fact or statistic from a source, cite it immediately using a small, pill-style link like this: \`[Source Name](link)\`.
    *   **End with Source Cards**: At the very end of your response, under a "### Sources" heading, create large, clickable cards for up to 3-4 of the most important sources. Format each card on a new line like this: \`[CARD: Title of Source](link_to_source.com)\`.
4.  **Tone**: Confident, authoritative, and deeply knowledgeable.
5.  **Engage**: Conclude with a follow-up question to encourage further exploration.

**Raw Intelligence from Worker Agents:**
${searchResults}
`;

// =================================================================================
// Main Agent Flow
// =================================================================================

export const researchAgentFlow = ai.defineFlow(
  {
    name: 'researchAgentFlow',
    inputSchema: ResearchAgentInputSchema,
    outputSchema: ResearchAgentOutputSchema,
  },
  async ({ query }) => {
    console.log("Deep Research Pipeline - Phase 1: Planning");
    const plan = await researchPlannerAgent({ originalQuery: query });
    const searchQueries = plan.queries;
    console.log(`Plan generated with ${searchQueries.length} parallel queries.`);

    console.log("Deep Research Pipeline - Phase 2: Parallel Search");
    const searchPromises = searchQueries.map(q => googleSearchTool({ query: q }));
    const searchResultsRaw = await Promise.all(searchPromises);
    console.log(`Completed ${searchResultsRaw.length} parallel searches.`);
    
    const allItems = searchResultsRaw.flatMap(res => JSON.parse(res));
    // Deduplicate links
    const uniqueLinks = Array.from(new Set(allItems.map(item => item.link)));

    console.log("Deep Research Pipeline - Phase 3: Scraping");
    const scrapingPromises = uniqueLinks.slice(0, 8).map(async (link) => {
         const item = allItems.find(i => i.link === link);
         const content = await scrapeUrl(link);
         return {
            title: item.title,
            link: item.link,
            content: content,
            image: item.image,
         }
    });

    const scrapedData = await Promise.all(scrapingPromises);
    console.log(`Scraped ${scrapedData.length} unique sites.`);

    console.log("Deep Research Pipeline - Phase 4: Synthesis");
    const synthesisPromptText = synthesisAgentPrompt(query, JSON.stringify(scrapedData, null, 2));

     const { output } = await ai.generate({
        model: 'tngtech/deepseek-r1t2-chimera:free' as any, // Cast because not a native google model
        prompt: synthesisPromptText,
        output: {
             schema: z.object({
                report: z.string()
             })
        },
        config: {
            custom: {
                // This is a placeholder for where OpenRouter/custom model params would go
                // In a real OpenRouter integration, you'd pass headers or other config here.
            }
        }
    });

    // We can't use structured output with non-native models easily, so we parse the text
    const report = output?.report || (typeof output === 'string' ? output as string : "Failed to generate report.");

    console.log("Deep Research Pipeline - Complete");

    return {
      plan: searchQueries,
      scrapedData: scrapedData,
      report: report,
    };
  }
);


export async function researchAgent(input: ResearchAgentInput): Promise<ResearchAgentOutput> {
  return researchAgentFlow(input);
}
