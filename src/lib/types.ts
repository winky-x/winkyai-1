
export type AIMode = 'deep-research' | 'search' | 'code' | 'uncensored' | 'vision';

export type ResearchData = {
    plan: string[];
    scrapedData: {
        title: string;
        link: string;
        content: string;
        image?: string;
    }[];
    report: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  contentForAI?: string; // Optional field for the full content including hidden context
  file?: { data: string; type: string; name: string };
  aiMode?: AIMode;
  tool_call_id?: string;
  state?: 'planning' | 'in-progress' | 'complete';
  researchData?: Partial<ResearchData>; // Can be partial during the process
};

export type ChatSession = {
    id: string;
    name: string;
    messages: Message[];
}
