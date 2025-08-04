
"use client";

import { useState, useEffect, useCallback } from "react";
import type { ChatSession, Message, AIMode, HandleMessageSubmitParams, ModelUsage } from "@/lib/types";
import { useToast } from "./use-toast";

// Helper to deep clone an object for safe state updates
function deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }
    // A simple and effective way to deep clone JSON-compatible objects
    return JSON.parse(JSON.stringify(obj));
}

// Function to safely load chats from localStorage
function loadChats(): ChatSession[] {
    if (typeof window === 'undefined') {
        return [];
    }

    try {
        const savedChats = localStorage.getItem("chatHistory");
        if (savedChats) {
            const parsedChats: ChatSession[] = JSON.parse(savedChats);
            // Basic validation
            if (Array.isArray(parsedChats)) {
                return parsedChats.filter(chat => chat && chat.id && Array.isArray(chat.messages));
            }
        }
    } catch (e) {
        console.error("Failed to parse chats from localStorage, clearing it.", e);
        localStorage.removeItem("chatHistory");
    }
    return [];
}


export function useChat() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  // Load chats from localStorage only on the client side after mount
  useEffect(() => {
    const loadedChats = loadChats();
    setChats(loadedChats);
    if (loadedChats.length > 0) {
      setActiveChatId(loadedChats[0].id);
    } else {
      // If no chats exist, create a new one
      const newChatId = crypto.randomUUID();
      const newChatSession: ChatSession = {
         id: newChatId,
         name: "New Chat",
         messages: []
      };
      setChats([newChatSession]);
      setActiveChatId(newChatId);
    }
  }, []);

  // Effect to save chats to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined' && chats.length > 0) {
      try {
        const serializableChats = deepClone(chats);
        localStorage.setItem("chatHistory", JSON.stringify(serializableChats));
      } catch (e) {
        console.error("Failed to save chats to localStorage", e);
      }
    }
  }, [chats]);

  const activeChat = chats.find((chat) => chat.id === activeChatId);

  const createNewChat = useCallback(() => {
     const newChatId = crypto.randomUUID();
     const newChatSession: ChatSession = {
        id: newChatId,
        name: "New Chat",
        messages: []
     };
     setChats(prev => [newChatSession, ...prev]);
     setActiveChatId(newChatId);
  }, []);

  const handleMessageSubmit = useCallback(
    async (params: HandleMessageSubmitParams) => {
      const { userInput, contentForAI, aiMode, file, isCodeMode, isUncensoredMode } = params;
      setIsGenerating(true);

      if (!userInput && !file) {
          console.warn("handleMessageSubmit called with no input or file.");
          setIsGenerating(false);
          return;
      }

      const finalAiMode = isCodeMode ? 'code' : isUncensoredMode ? 'uncensored' : aiMode;

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: userInput || (file ? `[File: ${file.name}]` : ''),
        contentForAI: contentForAI || userInput,
        file: file,
        aiMode: finalAiMode,
        state: 'complete',
      };
      
      let currentChatId = activeChatId;
      // If there is no active chat for some reason, create one.
      if (!currentChatId) {
          const newChatId = crypto.randomUUID();
          const newName = userInput.split(' ').slice(0, 5).join(' ') || "New Chat";
          const newChat: ChatSession = { id: newChatId, name: newName, messages: [] };
          currentChatId = newChat.id;
          setChats(prev => [newChat, ...prev]);
          setActiveChatId(newChatId);
      }

      setChats(prev => {
          const newChats = deepClone(prev);
          const chatToUpdate = newChats.find(c => c.id === currentChatId);
          if (chatToUpdate) {
              if (chatToUpdate.messages.length === 0 && userInput) {
                  chatToUpdate.name = userInput.split(' ').slice(0, 5).join(' ');
              }
              chatToUpdate.messages.push(userMessage);
          }
          return newChats;
      });
      
      const assistantMessageId = crypto.randomUUID();
      const assistantMessage: Message = {
          id: assistantMessageId,
          role: "assistant",
          content: '',
          state: finalAiMode === 'deep-research' ? 'planning' : 'in-progress',
          aiMode: finalAiMode,
          ...(finalAiMode === 'deep-research' && { researchData: { plan: [], scrapedData: [], report: "" } }),
          modelUsage: { modelUsed: '', failedModels: [] }
      };

      setChats(prev => {
          const newChats = deepClone(prev);
          const chatToUpdate = newChats.find(c => c.id === currentChatId);
          if (chatToUpdate) {
              chatToUpdate.messages.push(assistantMessage);
          }
          return newChats;
      });

      // Prepare history for API call, excluding non-serializable parts like `file`
      const historyForApi = chats.find(c => c.id === currentChatId)?.messages.map(m => {
          const { file, ...rest } = m;
          return rest;
      }) || [];


      try {
        const responseStream = await fetch('/api/genkit/flow/generateSmartResponseStream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                voiceTranscription: contentForAI || userInput,
                ultraMode: finalAiMode === 'deep-research',
                chatHistory: [...historyForApi, userMessage], // Send the new user message too
                aiMode: finalAiMode,
            })
        });

        if (!responseStream.ok) {
            const errorBody = await responseStream.text();
            throw new Error(`API error: ${responseStream.status} - ${errorBody}`);
        }
        
        const contentType = responseStream.headers.get('content-type');
        
        // Handle Deep Research JSON response
        if (contentType && contentType.includes('application/json')) {
            const result = await responseStream.json();
            
            if (result.error) {
                 throw new Error(result.details || result.error);
            }

            setChats(prev => {
                const newChats = deepClone(prev);
                const chat = newChats.find(c => c.id === currentChatId);
                const msg = chat?.messages.find(m => m.id === assistantMessageId);
                if (msg) {
                    msg.content = result.smartResponse || "Research completed.";
                    msg.researchData = result.researchData;
                    msg.modelUsage = result.modelUsage;
                    msg.state = 'complete';
                }
                return newChats;
            });
            return; // End execution for deep research
        }

        // Handle standard SSE streaming response
        const reader = responseStream.body?.getReader();
        if (!reader) throw new Error("Failed to get stream reader.");
        const decoder = new TextDecoder();
        let receivedContent = "";

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            // SSE format is `data: {...}\n\n`
            const lines = chunk.split('\n\n');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const json = JSON.parse(line.substring(6));
                        if (json.text) {
                            receivedContent += json.text;
                            setChats(prev => {
                                const newChats = deepClone(prev);
                                const msg = newChats.find(c => c.id === currentChatId)?.messages.find(m => m.id === assistantMessageId);
                                if (msg) msg.content = receivedContent;
                                return newChats;
                            });
                        }
                    } catch (e) {
                        console.warn("Failed to parse stream chunk:", line);
                    }
                }
            }
        }
        
        setChats(prev => {
            const newChats = deepClone(prev);
            const msg = newChats.find(c => c.id === currentChatId)?.messages.find(m => m.id === assistantMessageId);
            if (msg) msg.state = 'complete';
            return newChats;
        });

      } catch (error: any) {
        console.error("Error generating response stream:", error);
        toast({
          variant: 'destructive',
          title: 'AI Response Failed.',
          description: error.message || 'Failed to get a response from the AI.',
        });
        setChats(prev => {
            const newChats = deepClone(prev);
            const msg = newChats.find(c => c.id === currentChatId)?.messages.find(m => m.id === assistantMessageId);
            if(msg) {
                msg.content = `I'm sorry, an error occurred: ${error.message}`;
                msg.state = 'complete';
            }
            return newChats;
        });
      } finally {
        setIsGenerating(false);
        if (aiMode === 'search' || aiMode === 'deep-research') {
          // This should be part of the chat-view's state, not here.
          // The calling component will handle this state change.
        }
      }
    }, [activeChatId, chats, toast]);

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
