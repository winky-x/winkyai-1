"use client";

import { useState, useEffect, useCallback } from "react";
import type { ChatSession, Message, AIMode, HandleMessageSubmitParams, ModelUsage } from "@/lib/types"; // Added ModelUsage import
import { generateSmartResponseStream } from "@/ai/flows/generate-smart-response";
import { useToast } from "./use-toast";

// Helper to deep clone and sanitize an object for serialization
function deepCloneAndSanitize<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    // Handle known serializable types like Date if necessary, though less common in chat data
    if (obj instanceof Date) {
        return new Date(obj.getTime()) as any;
    }

    if (Array.isArray(obj)) {
        return obj.map(item => deepCloneAndSanitize(item)) as any;
    }

    // Create a new object with serializable properties
    const sanitizedObj: any = {};
    for (const key in obj) {
        // Use hasOwnProperty to avoid iterating over prototype properties
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            const value = (obj as any)[key];
            // Check for functions, undefined, and potentially non-plain objects
            if (typeof value !== 'function' && value !== undefined) {
                 try {
                     // Attempt to serialize and deserialize as a strict check for serializability
                     // This will throw if the value is not JSON stringifiable
                     sanitizedObj[key] = deepCloneAndSanitize(JSON.parse(JSON.stringify(value)));
                 } catch (e) {
                      console.warn(`Skipping non-serializable property "${key}" during sanitization:`, value, e);
                      // Optionally set to a default serializable value like null or string representation
                      sanitizedObj[key] = `[Non-serializable data for ${key}]`; // Provide a placeholder
                 }
            }
        }
    }
    return sanitizedObj;
}

// Function to safely load and sanitize chats from localStorage
function loadSanitizedChats(): ChatSession[] {
    if (typeof window === 'undefined') {
        // Return empty array if window (and thus localStorage) is not available (e.g., during SSR)
        return [];
    }

    const savedChats = localStorage.getItem("chatHistory");
    if (!savedChats) {
        return [];
    }

    try {
        const parsedChats: ChatSession[] = JSON.parse(savedChats);

        // Perform robust sanitization after parsing
        const sanitizedChats = parsedChats
          .filter(chat => chat && typeof chat === 'object' && Array.isArray(chat.messages)) // Basic shape check
          .map(chat => {
            const sanitizedChat = deepCloneAndSanitize(chat) as ChatSession; // Deep clone and sanitize

            // Ensure essential properties exist and messages are sanitized
            if (!sanitizedChat.id) sanitizedChat.id = crypto.randomUUID();
            if (!sanitizedChat.messages) sanitizedChat.messages = [];
            sanitizedChat.messages = sanitizedChat.messages
                .filter(msg => msg && typeof msg === 'object') // Filter out invalid message objects
                .map(msg => ({ ...msg, state: msg.state || 'complete' })); // Ensure state exists and is string


            return sanitizedChat;
          });

        return sanitizedChats;

    } catch (e) {
        console.error("Failed to parse or sanitize chats from localStorage on load", e);
        // Clear localStorage on error to prevent persistent issues
        localStorage.removeItem("chatHistory");
        return []; // Return empty array on error
    }
}


export function useChat() {
  // Initialize state directly by loading and sanitizing from localStorage
  const [chats, setChats] = useState<ChatSession[]>(loadSanitizedChats());
  // Initialize activeChatId based on loaded chats, or null if none
  const [activeChatId, setActiveChatId] = useState<string | null>(chats.length > 0 ? chats[0].id : null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();


  // Effect to save chats to localStorage whenever the chats state changes
  useEffect(() => {
    // Only save if chats array is initialized (it should be now)
    if (chats && chats.length > 0) {
         try {
             // Sanitize before saving to prevent saving non-serializable data
             const serializableChats = deepCloneAndSanitize(chats);
             localStorage.setItem("chatHistory", JSON.stringify(serializableChats));
         } catch (e) {
             console.error("Failed to stringify or sanitize chats for localStorage on save", e);
             // Handle error if saving fails
         }
    } else if (chats && chats.length === 0) {
        // If chats become empty, remove the item
      localStorage.removeItem("chatHistory");
    }
     // Dependency array includes chats to save whenever chats state changes
     // Adding JSON.stringify(chats) might prevent excessive saves if only object references change,
     // but deepCloneAndSanitize should handle this by creating new objects.
  }, [chats]);


  const activeChat = chats.find((chat) => chat.id === activeChatId);

  const createNewChat = useCallback(() => {
    // Generate a new ID immediately when creating a new chat
     const newChatId = crypto.randomUUID();
     const newChatSession: ChatSession = {
        id: newChatId,
        name: "New Chat", // Temporary name, will be updated on first message
        messages: []
     };
     setChats(prev => {
         // Ensure the new chat is at the beginning
         const updatedChats = [newChatSession, ...prev];
         return updatedChats;
     });
     setActiveChatId(newChatId); // Set the new chat as active
  }, [setChats, setActiveChatId]);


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
  }, [setChats]);

  const appendMessage = useCallback((chatId: string, message: Message) => {
      setChats(prev => prev.map(chat => {
          if (chat.id === chatId) {
               // Append message and ensure chat object is new for state update
              return { ...chat, messages: [...chat.messages, message] };
          }
          return chat;
      }));
  }, [setChats]);


  const handleMessageSubmit = useCallback(
    async (params: HandleMessageSubmitParams) => {
      const { userInput, contentForAI, aiMode, file, isCodeMode, isUncensoredMode } = params;
      setIsGenerating(true);

      // Validate input
      if (!userInput && !file) {
          console.warn("Attempted to submit empty message without a file.");
          setIsGenerating(false);
          return; // Do nothing if input is empty
      }


      const finalAiMode = isCodeMode ? 'code' : isUncensoredMode ? 'uncensored' : aiMode;

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        // Ensure content is always a string
        content: userInput || (file ? `[File: ${file.name}]` : ''),
        contentForAI: contentForAI || userInput || '', // Ensure contentForAI is always a string
        file: file || undefined, // File might be non-serializable, keep it only for client-side if needed
        aiMode: finalAiMode || undefined,
        state: 'complete', // User messages are immediately complete
      };

      let currentChatId = activeChatId;

       // If no active chat, create a new one BEFORE appending the user message
       if (!currentChatId) {
            const newChat: ChatSession = {
              id: crypto.randomUUID(),
              name: userInput.split(' ').slice(0, 5).join(' ') || file?.name || "New Chat",
              messages: [], // Start with empty messages, user message will be appended next
            };
            currentChatId = newChat.id;
            // Use functional update to ensure we're working with the latest state
            setChats(prev => [newChat, ...prev]);
            setActiveChatId(currentChatId);

             // It might be necessary to wait for the state update to propagate
             // before using currentChatId for appending the message.
             // For simplicity, we proceed, but be aware this could be a source of race conditions
             // if state updates are slow or component re-renders lag.
        }

       // Append user message to the determined currentChatId
       // Need to ensure the state has updated with the new chat if one was created
       // A simple way is to find the chat by ID from the *current* state
        setChats(prevChats => {
            const chatToUpdate = prevChats.find(chat => chat.id === currentChatId);
            if (chatToUpdate) {
                 // Create a new chat object with the appended message
                const updatedChat = {
                    ...chatToUpdate,
                    messages: [...chatToUpdate.messages, userMessage]
                };
                // Replace the old chat object with the updated one
                return prevChats.map(chat => chat.id === currentChatId ? updatedChat : chat);
            }
            console.error("Could not find chat to append user message:", currentChatId);
            return prevChats; // Return previous state if chat not found
        });


      // The chat history that will be sent to the AI.
      // Ensure we use the state *after* the user message has been appended.
      // A simple approach is to use a timeout or ensure the appendMessage is awaited
      // if it were designed to be awaited. Since it uses setChats, it's async.
      // Let's fetch the latest state right after the append call
       const latestChatsAfterAppend = await new Promise<ChatSession[]>(resolve => {
           // Use a small timeout to allow state update to process
           setTimeout(() => setChats(prev => { resolve(prev); return prev; }), 0);
       });

      const currentChatForAI = latestChatsAfterAppend.find(chat => chat.id === currentChatId);


      const serializableHistory = (currentChatForAI?.messages || [])
        .filter(m => m.state === 'complete' && m.role !== 'system') // Filter complete non-system messages
         .map(({ id, file, state, ...rest }) => ({
             ...rest,
             // Ensure content is a string for the API, handle null/undefined safely
             content: typeof rest.content === 'string' ? rest.content : JSON.stringify(rest.content ?? '')
         })); // Remove client-specific fields


        // Filter out any messages with null or empty content after stripping, unless it's a tool call message
        const cleanedHistory = serializableHistory.filter(m =>
            (m.content !== null && m.content !== undefined && m.content !== '') ||
            (m.role === 'assistant' && m.tool_calls && m.tool_calls.length > 0) // Keep assistant tool_call messages even if content is null, now that tool_calls is typed
        );


      const assistantMessageId = crypto.randomUUID();
      const assistantMessage: Message = {
          id: assistantMessageId,
          role: "assistant",
          content: '', // Start with empty content for streaming
          state: finalAiMode === 'deep-research' ? 'planning' : 'in-progress',
          aiMode: finalAiMode || undefined,
          ...(finalAiMode === 'deep-research' && { researchData: { plan: [], scrapedData: [], report: "" } }),
          modelUsage: { modelUsed: 'None', failedModels: [] } // Initialize model usage
      };

      // Append the initial assistant message immediately
       setChats(prevChats => {
           const chatToUpdate = prevChats.find(chat => chat.id === currentChatId);
            if (chatToUpdate) {
                 const updatedChat = {
                    ...chatToUpdate,
                    messages: [...chatToUpdate.messages, assistantMessage]
                };
                return prevChats.map(chat => chat.id === currentChatId ? updatedChat : chat);
            }
            console.error("Could not find chat to append assistant message:", currentChatId);
            return prevChats; // Return previous state if chat not found
       });


      try {
        const responseStream = await generateSmartResponseStream({
          voiceTranscription: contentForAI || userInput,
          ultraMode: finalAiMode === 'deep-research',
          chatHistory: cleanedHistory as any, // Cast as any to match server schema
          aiMode: finalAiMode,
        });

        if (!responseStream) {
             const errorMsg = "The AI service returned an invalid response stream object.";
             console.error(errorMsg);
             throw new Error(errorMsg);
        }

        if (!responseStream.ok) {
             let errorDetails = "Unknown AI service error.";
             let modelUsageInfo: ModelUsage | undefined = undefined;
             try {
                 const errorData = await responseStream.json();
                 errorDetails = errorData.details || errorData.error || JSON.stringify(errorData);
                 // Attempt to extract model usage from error response if available
                 if (errorData.modelUsage) {
                     modelUsageInfo = errorData.modelUsage;
                     updateMessage(currentChatId, assistantMessageId, { modelUsage: modelUsageInfo });
                 }
             } catch (e) {
                 console.error("Failed to parse AI service error response:", e);
                 errorDetails = `AI service error: ${responseStream.status}. Could not parse error details.`;
             }
            throw new Error(`AI service error: ${responseStream.status} - ${errorDetails}`);
        }

        // Deep research returns a single JSON object, not a stream of text.
        if (finalAiMode === 'deep-research') {
            const result = await responseStream.json();
             console.log("Deep research complete:", result);
            updateMessage(currentChatId, assistantMessageId, {
                content: result.smartResponse || "Deep research completed, but no summary was generated.",
                researchData: result.researchData,
                modelUsage: result.modelUsage,
                state: 'complete'
            });
            return;
        }

        // Handle standard text streaming (Server-Sent Events)
        const reader = responseStream.body?.getReader();
        if (!reader) {
             throw new Error("Failed to get reader from response stream body.");
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let receivedContent = "";
        let modelInfo: ModelUsage | undefined = undefined;


        while (true) {
            const { done, value } = await reader.read();
            if (done) {
                console.log("Stream finished.");
                break;
            }

            buffer += decoder.decode(value, { stream: true });

            // Process complete lines ending with \n\n (SSE format)
            const lines = buffer.split('\n\n');
            buffer = lines.pop() || ""; // Keep the last incomplete line in the buffer

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    try {
                        const json = JSON.parse(line.substring(6));
                        if (json.text) {
                             receivedContent += json.text;
                            // Update message content as chunks arrive
                             setChats(prev => prev.map(chat => {
                                if (chat.id === currentChatId) {
                                    return {
                                        ...chat,
                                        messages: chat.messages.map(msg => {
                                            if (msg.id === assistantMessageId) {
                                                // Append the new text chunk
                                                return {...msg, content: (msg.content || '') + json.text, state: 'in-progress' };
                                            }
                                            return msg;
                                        })
                                    };
                                }
                                return chat;
                            }));
                        } else if (json.modelUsage) {
                            // Handle model usage info if sent during the stream
                            modelInfo = json.modelUsage;
                             updateMessage(currentChatId, assistantMessageId, { modelUsage: json.modelUsage });
                        }
                        // Handle other potential JSON message types (e.g., tool calls) if needed
                        if (json.toolCalls) {
                            console.log("Received tool calls during stream:", json.toolCalls);
                            // Stop the stream and handle tool calls - this requires a follow-up call
                            // For now, we'll just log and mark the message as complete to avoid infinite loading
                             updateMessage(currentChatId, assistantMessageId, { // state is correctly typed now
                                // Optionally store tool call info in the message object
                                // tool_calls: json.toolCalls // You might need to add tool_calls to your Message type
                            });
                            reader.cancel("Tool call received"); // Cancel the current stream
                            return; // Exit the function after handling tool call
                        }

                    } catch (e) {
                        console.warn("Failed to parse stream chunk JSON:", e, "Chunk:", line);
                         // Optionally update the message with an error indicator
                         setChats(prev => prev.map(chat => {
                            if (chat.id === currentChatId) {
                                return {
                                    ...chat,
                                    messages: chat.messages.map(msg => {
                                        if (msg.id === assistantMessageId) {
                                            return {...msg, content: (msg.content || '') + `\n[Error parsing stream chunk]`, state: 'in-progress' };
                                        }
                                        return msg;
                                    })
                                };
                            }
                            return chat;
                        }));
                    }
                }
            }
        }

        // After the stream is done, mark the message as complete
        updateMessage(currentChatId, assistantMessageId, {
            content: receivedContent || "No content received from stream.", // Ensure content is not empty
            state: 'complete',
            modelUsage: modelInfo || { modelUsed: 'Unknown', failedModels: [] } // Use collected model info or default
        });


      } catch (error: any) {
        console.error("Error generating response stream:", error);
        toast({
          variant: 'destructive',
          title: 'AI Response Failed.',
          description: error.message || 'Failed to get a response from the AI service.',
        });
         // Update the assistant message with an error state and message
        updateMessage(currentChatId, assistantMessageId, {
            content: `I'm sorry, but an error occurred while generating the response: ${error.message}`,
            state: 'complete', // Mark as complete even with error
             modelUsage: error.modelUsage || { modelUsed: "None", failedModels: [] } // Include model usage from error if available
        });
      } finally {
        setIsGenerating(false);
      }
    }, [activeChatId, appendMessage, updateMessage, toast, setChats, setActiveChatId, createNewChat]
  );


  // Effect to set initial active chat if chats are loaded and none is active
  useEffect(() => {
      if (chats.length > 0 && activeChatId === null) {
          console.log("Chats loaded and no active chat, setting first chat as active.");
          setActiveChatId(chats[0].id);
      } else if (chats.length === 0 && activeChatId !== null) {
          // Case where chats become empty but activeChatId is still set
          setActiveChatId(null);
      }
  }, [chats, activeChatId, setActiveChatId]); // Depend on chats and activeChatId and the setter

   // Effect to create a new chat if chats array is empty after initial load
   useEffect(() => {
       // This effect runs after the initial state is set from localStorage.
       // If chats is still empty, create a new chat.
       if (chats.length === 0 && activeChatId === null && typeof window !== 'undefined') {
            console.log("Chats empty after load, creating a new chat session.");
             createNewChat();
       }
   }, [chats, activeChatId, createNewChat]); // Depend on chats, activeChatId, and createNewChat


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
