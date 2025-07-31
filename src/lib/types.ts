

export type AIMode = 'deep-research' | 'search' | 'code' | 'uncensored' | 'vision';

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  contentForAI?: string; // Optional field for the full content including hidden context
  file?: { data: string; type: string; name: string };
  aiMode?: AIMode;
};

export type ChatSession = {
    id: string;
    name: string;
    messages: Message[];
}
