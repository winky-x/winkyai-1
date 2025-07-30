
export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  contentForAI?: string; // Optional field for the full content including hidden context
};

export type ChatSession = {
    id: string;
    name: string;
    messages: Message[];
}
