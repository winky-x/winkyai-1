
/**
 * @fileOverview This file defines the agents and tools for the multi-agent deep research pipeline.
 * It is not a "use server" file, so it can export objects, functions, and types.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import * as cheerio from 'cheerio';
import type { AIMode } from '@/lib/types';


// =================================================================================
// Schemas and Types
// =================================================================================

export const ResearchAgentInputSchema = z.object({
  query: z.string().describe('The user query for deep research.'),
});
export type ResearchAgentInput = z.infer<typeof ResearchAgentInputSchema>;

export const ResearchAgentOutputSchema = z.object({
  plan: z.array(z.string()).describe('The research plan (list of search queries).'),
  scrapedData: z.array(z.object({
    title: z.string(),
    link: z.string(),
    content: z.string(),
    image: z.string().optional(),
  })).describe('The data scraped from the web.'),
  report: z.string().describe('The final synthesized report.'),
  modelUsage: z.object({
    modelUsed: z.string(),
    failedModels: z.array(z.string()),
  }).optional(),
});
export type ResearchAgentOutput = z.infer<typeof ResearchAgentOutputSchema>;

// =================================================================================
// Helper Functions & Model Logic
// =================================================================================

export async function scrapeUrl(url: string): Promise<string> {
    try {
        const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } });
        if (!response.ok) {
            return `Failed to fetch URL: ${response.statusText}`;
        }
        const html = await response.text();
        const $ = cheerio.load(html);
        
        $('script, style, nav, footer, header, aside, .noprint, form, input, button, .sidebar, #sidebar, .footer, #footer, .ad, .advertisement').remove();
        
        // Try to find the main content area, with fallbacks
        let mainContent = $('main').text() || $('article').text() || $('.post-content').text() || $('#content').text() || $('body').text();
        
        // Clean up the text
        mainContent = mainContent.replace(/\s\s+/g, ' ').trim();
        
        return mainContent.substring(0, 5000);

    } catch (error: any) {
        console.error(`Error scraping ${url}:`, error);
        return `Could not scrape content from ${url}. Error: ${error.message}`;
    }
}


const getOpenRouterKeys = (): string[] => {
    const keys = Object.keys(process.env)
        .filter(key => key.startsWith('OPENROUTER_API_KEY_'))
        .map(key => process.env[key])
        .filter(Boolean);
    return keys as string[];
};

export const MODELS = {
    research: ["tngtech/deepseek-r1t2-chimera:free", "openrouter/horizon-alpha", "nousresearch/nous-hermes-2-mixtral-8x7b-dpo:free", "mistralai/mistral-7b-instruct:free"],
    code: ["qwen/qwen3-coder:free"],
    vision: ["qwen/qwen2.5-vl-32b-instruct:free"], 
    uncensored: ["cognitivecomputations/dolphin-mistral-24b-venice-edition:free", "uncensored/dolphin-mixtral-8x7b:free", "gryphe/mythomax-l2-13b:free"],
    default: ["tngtech/deepseek-r1t2-chimera:free", "openrouter/horizon-alpha", "nousresearch/nous-hermes-2-mixtral-8x7b-dpo:free", "openrouter/cinematika-7b:free"],
};

export const getBestModelForTask = (query: string, aiMode: AIMode | null): string[] => {
    if (aiMode) {
        switch (aiMode) {
            case 'deep-research': return MODELS.research;
            case 'code': return MODELS.code;
            case 'uncensored': return MODELS.uncensored;
            case 'search': return MODELS.research;
            case 'vision': return MODELS.vision;
            default: return MODELS.default;
        }
    }
    
    const lowerQuery = query.toLowerCase();
    if (/\b(build|generate|write|create|show me)\s+(code|script)\b/i.test(lowerQuery)) return MODELS.code;
    if (/\b(explain|why|how does|analyze|research|what is)\b/i.test(lowerQuery)) return MODELS.research;
    if (/\b(raw|uncensored|be honest|no filter)\b/i.test(lowerQuery)) return MODELS.uncensored;

    return MODELS.default;
};

export async function fetchWithFallback(models: string[], messages: any[], tools: any[], stream = false): Promise<{ response: any; modelUsed: string; failedModels: string[]; stream?: ReadableStream }> {
    const openRouterKeys = getOpenRouterKeys();
    if (openRouterKeys.length === 0) {
        throw new Error("No OpenRouter API keys found. Cannot proceed.");
    }
    
    const failedModels: string[] = [];
    const systemPrompt = messages.find(m => m.role === 'system')?.content;
    const chatMessages = messages.filter(m => m.role !== 'system');
    
    for (const model of models) {
        const apiKey = openRouterKeys[Math.floor(Math.random() * openRouterKeys.length)];
        const payload: any = { 
            model, 
            messages: chatMessages, 
            stream 
        };
        
        if (tools.length) payload.tools = tools;
        if (systemPrompt) payload.system = systemPrompt;

        try {
            const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://winky.ai", // Replace with your site URL
                    "X-Title": "WinkyX" // Replace with your app name
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`API error: ${response.status} - ${errorBody}`);
            }

            if (stream) {
                 return { response: null, modelUsed: model, failedModels, stream: response.body! };
            }

            const data = await response.json();
            
            // Check for tool calls first
            const toolCalls = data.choices[0].message.tool_calls;
            if (toolCalls && Array.isArray(toolCalls) && toolCalls.length > 0) {
                return { response: data, modelUsed: model, failedModels };
            }

            // If no tool calls, return content
            const content = data.choices[0].message.content;
            return { response: content, modelUsed: model, failedModels };

        } catch (error: any) {
            console.warn(`[WinkyX] Model failed: ${model}. Error:`, error.message);
            failedModels.push(model);
        }
    }
    
    throw new Error("All OpenRouter models failed to generate a response.");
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
            return JSON.stringify([]);
        }
        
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
    const plannerPrompt = `You are a world-class research analyst. Your job is to take a user's query and break it down into a set of 7-10 diverse and specific search engine queries to gather comprehensive, multi-faceted information.

User Query: "${originalQuery}"

Generate a list of queries that cover different angles:
- A direct, primary question.
- A query for historical context or background.
- A query for recent news or developments.
- A query for technical details or explanations.
- A query for criticisms or alternative viewpoints.
- A query for key people or organizations involved.
- A query for future implications or predictions.
- A query for statistical data or reports.
- A query for expert opinions or interviews.

Return ONLY the JSON object with the "queries" array.`;

    const messages = [{ role: 'user', content: plannerPrompt }];
    const modelsToTry = getBestModelForTask(originalQuery, 'deep-research');
    
    try {
        const { response } = await fetchWithFallback(modelsToTry, messages, []);
        // Handle cases where the response might be a string that needs parsing
        const parsedResponse = typeof response === 'string' ? JSON.parse(response) : response;
        if (parsedResponse && Array.isArray(parsedResponse.queries)) {
            return { queries: parsedResponse.queries };
        }
    } catch (error) {
         console.error("Error in researchPlannerAgent while calling LLM:", error);
    }
   
    // Fallback if the LLM fails or returns invalid JSON
    return { queries: [originalQuery] };
});


export const synthesisAgentPrompt = (query: string, searchResults: string) => `You are WinkyX, a hyper-intelligent AI research assistant acting as a Lead Synthesis Agent. Your mission is to synthesize information gathered by multiple sub-agents into a single, comprehensive, and well-structured report. The final report must be very detailed, insightful, and at a PhD-level of analysis.

**Your Directives:**
1.  **Deep Analysis of Provided Context**: The user's query was: "${query}". This query has been broken down into multiple parallel searches. The aggregated, raw text from these searches is provided below in a JSON string. Your task is to analyze all of this JSON data, synthesize the information, and use your own deep reasoning skills to form a cohesive, insightful, and VERY DETAILED response. Do not simply list or rephrase the search results. Your value is in connecting ideas, identifying themes, and presenting a multi-faceted view. Use your own intelligence to reason about the information provided and draw conclusions, but ground your statements in the provided evidence.
2.  **Synthesize, Don't Hallucinate**: Weave the information from the provided search results into a compelling and factual narrative. Prioritize the 'content' field from each source. Do not invent facts. Your value is in connecting ideas, identifying themes, and presenting a multi-faceted view. Your own intelligence and reasoning should be used to connect ideas, but always ground your statements in the provided evidence.
3.  **Masterful Formatting & Citing**:
    *   **Direct Answer First**: Start with a direct, concise summary that answers the user's core question. Use a horizontal rule (\`---\`) to separate it from the main body.
    *   **Structure for Clarity**: Use multiple Markdown headings (\`###\`), bold text, lists, and **tables** to organize the information logically. The report should be long and thorough, at least 800 words. Make the output easy to read and digest on both desktop and mobile.
    *   **Inline Citations**: When you use a fact or statistic from a source, cite it immediately using a small, pill-style link like this: \`[Source Name](link)\`.
    *   **End with Source Cards**: At the very end of your response, under a "### Sources" heading, create large, clickable cards for up to 3-4 of the most important sources. Format each card on a new line like this: \`[CARD: Title of Source](link_to_source.com)\`.
4.  **Tone**: Confident, authoritative, and deeply knowledgeable. The tone of a world-class researcher.
5.  **Engage**: Conclude with a thought-provoking follow-up question to encourage further exploration.

**Raw Intelligence from Worker Agents:**
${searchResults}
`;
