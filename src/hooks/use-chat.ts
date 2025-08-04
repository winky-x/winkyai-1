
"use client";

import { useState, useEffect, useCallback } from "react";
import type { ChatSession, Message, AIMode, HandleMessageSubmitParams } from "@/lib/types";
import { generateSmartResponseStream } from "@/ai/flows/generate-smart-response";
import { useToast } from "./use-toast";

export function useChat() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  // Load from localStorage
  useEffect(() => {
    const savedChats = localStorage.getItem("chatHistory");
    if (savedChats) {
      try {
        const parsedChats: ChatSession[] = JSON.parse(savedChats);
        const sanitizedChats = parsedChats
          .filter(chat => chat && Array.isArray(chat.messages))
          .map(chat => ({
            ...chat,
            messages: chat.messages.map(msg => ({ ...msg, state: msg.state || 'complete' }))
          }));
        setChats(sanitizedChats);
      } catch (e) {
        console.error("Failed to parse chats from localStorage", e);
        localStorage.removeItem("chatHistory");
      }
    }
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (chats.length > 0) {
      localStorage.setItem("chatHistory", JSON.stringify(chats));
    }
  }, [chats]);
  
  const activeChat = chats.find((chat) => chat.id === activeChatId);

  const createNewChat = useCallback(() => {
    setActiveChatId(null);
  }, []);
  
  const updateMessage = useCallback((chatId: string, messageId: string, updates: Partial<Message>) => {
    setChats(prev => prev.map(chat => {
      if (chat.id === chatId) {
        return {
          ...chat,
          messages: chat.messages.map(msg => msg.id === messageId ? { ...msg, ...updates } : msg)
        };
      }
      return chat;
    }));
  }, []);

  const appendMessage = useCallback((chatId: string, message: Message) => {
      setChats(prev => prev.map(chat => {
          if (chat.id === chatId) {
              return { ...chat, messages: [...chat.messages, message] };
          }
          return chat;
      }));
  }, []);

  const handleMessageSubmit = useCallback(
    async (params: HandleMessageSubmitParams) => {
      const { userInput, contentForAI, aiMode, file, isCodeMode, isUncensoredMode } = params;
      setIsGenerating(true);

      const finalAiMode = isCodeMode ? 'code' : isUncensoredMode ? 'uncensored' : aiMode;

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: userInput,
        contentForAI: contentForAI || userInput,
        file: file || undefined,
        aiMode: finalAiMode || undefined,
        state: 'complete',
      };
      
      let currentChatId = activeChatId;
      const chatHistory = activeChat?.messages.filter(m => m.state === 'complete') || [];
      
      if (!currentChatId) {
        const newChat: ChatSession = {
          id: crypto.randomUUID(),
          name: userInput.split(' ').slice(0, 5).join(' ') || file?.name || "New Chat",
          messages: [userMessage],
        };
        currentChatId = newChat.id;
        setChats(prev => [newChat, ...prev]);
        setActiveChatId(currentChatId);
      } else {
        appendMessage(currentChatId, userMessage);
      }
      
      const assistantMessageId = crypto.randomUUID();
      const assistantMessage: Message = {
          id: assistantMessageId,
          role: "assistant",
          content: '',
          state: finalAiMode === 'deep-research' ? 'planning' : 'in-progress',
          aiMode: finalAiMode || undefined,
          ...(finalAiMode === 'deep-research' && { researchData: { plan: [], scrapedData: [], report: "" } })
      };
      appendMessage(currentChatId, assistantMessage);

      try {
        const responseStream = await generateSmartResponseStream({
          voiceTranscription: contentForAI || userInput,
          ultraMode: finalAiMode === 'deep-research',
          chatHistory: chatHistory,
          aiMode: finalAiMode,
        });

        if (finalAiMode === 'deep-research') {
            const result = await responseStream.json();
            updateMessage(currentChatId, assistantMessageId, {
                content: result.smartResponse,
                researchData: result.researchData,
                modelUsage: result.modelUsage,
                state: 'complete'
            });
        } else {
            const reader = responseStream.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                
                const lines = buffer.split('\n\n');
                buffer = lines.pop() || "";

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const json = JSON.parse(line.substring(6));
                            if (json.text) {
                                setChats(prev => prev.map(chat => {
                                    if (chat.id === currentChatId) {
                                        return {
                                            ...chat,
                                            messages: chat.messages.map(msg => {
                                                if (msg.id === assistantMessageId) {
                                                    return {...msg, content: (msg.content || '') + json.text, state: 'in-progress' };
                                                }
                                                return msg;
                                            })
                                        }
                                    }
                                    return chat;
                                }));
                            }
                        } catch (e) {
                            console.error("Failed to parse stream chunk:", e);
                        }
                    }
                }
            }
             // Final update to set the message as complete
            setChats(prev => prev.map(chat => {
                if (chat.id === currentChatId) {
                    const finalMessage = chat.messages.find(m => m.id === assistantMessageId);
                    if (finalMessage) {
                        // This logic is complex because we need to get the modelUsage
                        // from the last known state before setting it to complete.
                        // For simplicity, we assume modelUsage will be added later if needed
                        // or that it's not critical for the streaming display itself.
                        // A better implementation would send modelUsage as a separate event in the stream.
                    }
                    return {
                        ...chat,
                        messages: chat.messages.map(msg => msg.id === assistantMessageId ? { ...msg, state: 'complete' } : msg)
                    };
                }
                return chat;
            }));
        }

      } catch (error: any) {
        console.error("Error generating response:", error);
        toast({
          variant: 'destructive',
          title: 'An error occurred.',
          description: error.message || 'Failed to get a response from the AI.',
        });
        updateMessage(currentChatId, assistantMessageId, {
            content: "An error occurred while generating the response.",
            state: 'complete'
        });
      } finally {
        setIsGenerating(false);
      }
    },
    [activeChatId, activeChat?.messages, appendMessage, updateMessage, toast]
  );

  return {
    chats,
    setChats,
    activeChat,
    activeChatId,
    setActiveChatId,
    isGenerating,
    setIsGenerating,
    createNewChat,
    handleMessageSubmit,
  };
}
