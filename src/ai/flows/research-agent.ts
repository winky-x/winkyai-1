
'use server';
/**
 * @fileOverview A multi-agent deep research pipeline.
 */

import { ai } from '@/ai/genkit';
import { researchPlannerAgent, googleSearchTool, scrapeUrl, synthesisAgentPrompt, type ResearchAgentInput, ResearchAgentOutputSchema, type ResearchAgentOutput } from '@/ai/agents/research-agent';
import { z } from 'zod';


// =================================================================================
// Main Agent Flow
// =================================================================================

export const researchAgentFlow = ai.defineFlow(
  {
    name: 'researchAgentFlow',
    inputSchema: z.object({ query: z.string() }),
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
    
    const allItems = searchResultsRaw.flatMap(res => {
        try {
            const parsed = JSON.parse(res);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            console.error("Failed to parse search result chunk:", res);
            return [];
        }
    });

    // Deduplicate links
    const uniqueLinks = Array.from(new Set(allItems.map(item => item.link).filter(Boolean)));

    console.log("Deep Research Pipeline - Phase 3: Scraping");
    const scrapingPromises = uniqueLinks.slice(0, 8).map(async (link) => {
         const item = allItems.find(i => i.link === link);
         const content = await scrapeUrl(link);
         return {
            title: item?.title || 'Untitled',
            link: link,
            content: content,
            image: item?.image,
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
                report: z.string().describe("The final, comprehensive, and well-structured report synthesized from the provided research data.")
            })
        },
        config: {
            custom: {
                // This is a placeholder for where OpenRouter/custom model params would go
            }
        }
    });
    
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
