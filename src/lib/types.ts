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

// Define the structure for tool calls
export type ToolCall = {
    id: string;
    type: 'function';
    function: {
        name: string;
        arguments: string; // Arguments as a JSON string
    };
};


export type Message = {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  contentForAI?: string; // Content optimized for AI context
  file?: { data: string; type: string; name: string }; // File data for client-side handling
  aiMode?: AIMode;
  tool_call_id?: string; // Used for tool messages
  // Added 'tool-calling' state
  state?: 'planning' | 'in-progress' | 'complete' | 'tool-calling';
  researchData?: Partial<ResearchData>;
  modelUsage?: ModelUsage;
  // Added tool_calls for assistant messages that initiate tool use
  tool_calls?: ToolCall[];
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
