export type AIMode = 'deep-research' | 'search' | 'code' | 'uncensored' | 'vision' | null;

export type ModelUsage = {
    modelUsed: string;
    failedModels: string[];
}

export type ResearchData = {
    plan: string[];
    scrapedData: {
        title: string;
        link: string;
        content: string;
        image?: string;
    }[];
    report: string;
    modelUsage?: ModelUsage;
};

export type Message = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  contentForAI?: string;
  file?: { data: string; type: string; name: string };
  aiMode?: AIMode;
  tool_call_id?: string;
  state?: 'planning' | 'in-progress' | 'complete';
  researchData?: Partial<ResearchData>;
  modelUsage?: ModelUsage;
};

export type ChatSession = {
    id: string;
    name: string;
    messages: Message[];
}


export type HandleMessageSubmitParams = {
  userInput: string;
  contentForAI?: string;
  aiMode: AIMode;
  file?: { data: string; type: string; name: string };
  isCodeMode: boolean;
  isUncensoredMode: boolean;
};
