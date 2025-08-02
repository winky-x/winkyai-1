
"use client";

import { useState, useCallback, useEffect } from "react";
import type { ChatSession, Message, AIMode, ResearchData } from "@/lib/types";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { useToast } from "@/hooks/use-toast";
import { Sidebar } from "@/components/winkyai/sidebar";
import { ChatView } from "@/components/winkyai/chat-view";
import { extractTextFromFile } from "@/ai/flows/extract-text-from-file";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import Image from "next/image";

export default function Home() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakMode, setSpeakMode] = useState(false);
  const { toast } = useToast();
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [userName, setUserName] = useState("User");

  // New state for toggle modes
  const [isCodeMode, setIsCodeMode] = useState(false);
  const [isUncensoredMode, setIsUncensoredMode] = useState(false);

  useEffect(() => {
    setAudio(new Audio());
  }, []);

  useEffect(() => {
    // On initial load, always close the sidebar for a clean start on desktop.
    // This will be overridden by media queries for mobile.
    if (typeof window !== 'undefined' && window.innerWidth > 768) {
      setSidebarOpen(true);
    } else {
      setSidebarOpen(false);
    }
  }, []);

  const speak = useCallback(async (text: string) => {
    if (!text || !audio) return;
    try {
      const { audioDataUri } = await textToSpeech({ textToSpeak: text });
      if (audio && audioDataUri) {
        audio.src = audioDataUri;
        audio.play().catch(e => console.error("Audio playback failed:", e));
      }
    } catch (error: any) {
        if (error.message.includes('429 Too Many Requests')) {
            console.warn("Text-to-speech quota exceeded. Skipping audio generation.");
            return;
        }
        console.error("Error generating speech:", error);
        toast({
            variant: "destructive",
            title: "Speech Generation Failed",
            description: "Could not generate audio for the response. Quota may be exceeded.",
        });
    }
  }, [toast, audio]);

  const handleMessageSubmit = useCallback(async ({ userInput, aiMode, file }: { userInput: string; aiMode: AIMode | null, file?: { data: string, type: string, name: string} }) => {
    if (!userInput && !file) return;

    setIsGenerating(true);

    let contentForAI = userInput;
    let contentForDisplay = userInput;
    let fileForMessage = file;

    if (file) {
        try {
            const { extractedText } = await extractTextFromFile({ fileDataUri: file.data });
            contentForAI = `File: ${file.name}\n\n${extractedText}\n\n${userInput}`;
            contentForDisplay = userInput;
        } catch (error) {
            console.error("Error extracting text from file:", error);
            toast({
                variant: "destructive",
                title: "File Processing Error",
                description: "Could not extract text from the uploaded file.",
            });
            setIsGenerating(false);
            return;
        }
    }
    
    let finalAiMode = aiMode;
    if (isCodeMode) finalAiMode = 'code';
    if (isUncensoredMode) finalAiMode = 'uncensored';


    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: contentForDisplay,
      contentForAI: contentForAI,
      file: fileForMessage,
      aiMode: finalAiMode || undefined,
    };

    let currentChatId = activeChatId;
    let newChatCreated = false;
    let currentMessages: Message[] = [];
    let researchMessageId: string | null = null;


    if (!currentChatId) {
        const newChat: ChatSession = {
            id: crypto.randomUUID(),
            name: userInput.split(' ').slice(0, 5).join(' ') || file?.name || "New Chat",
            messages: [userMessage],
        };
        setChats(prev => [newChat, ...prev]);
        setActiveChatId(newChat.id);
        currentChatId = newChat.id;
        newChatCreated = true;
        currentMessages = newChat.messages;
    } else {
        setChats(prev => prev.map(chat => {
            if (chat.id === currentChatId) {
                const updatedChat = {...chat, messages: [...chat.messages, userMessage]};
                currentMessages = updatedChat.messages;
                return updatedChat;
            }
            return chat;
        }));
    }

    // For deep research, add a placeholder message first
    if (finalAiMode === 'deep-research') {
        const researchMessage: Message = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: '',
            state: 'planning', // Initial state
        };
        researchMessageId = researchMessage.id;
        setChats(prev => prev.map(chat => 
            chat.id === currentChatId ? {...chat, messages: [...chat.messages, researchMessage]} : chat
        ));
    }


    try {
      const chatHistoryForApi = (currentMessages.slice(0, -1) || []).map(m => ({
          role: m.role as 'user' | 'assistant' | 'system' | 'tool',
          content: m.contentForAI || m.content,
          tool_call_id: m.tool_call_id,
      }));
      
      const onResearchUpdate = (researchData: ResearchData) => {
        if (finalAiMode === 'deep-research' && researchMessageId) {
             setChats(prev => prev.map(chat => {
                if (chat.id === currentChatId) {
                    const newMessages = chat.messages.map(m => {
                        if (m.id === researchMessageId) {
                            return { ...m, state: 'in-progress', researchData };
                        }
                        return m;
                    });
                    return {...chat, messages: newMessages};
                }
                return chat;
            }));
        }
      };


      const response = await generateSmartResponse({
          voiceTranscription: contentForAI,
          ultraMode: finalAiMode === 'deep-research',
          chatHistory: chatHistoryForApi,
          aiMode: finalAiMode,
      }, onResearchUpdate);

      const responseContent = response.smartResponse;
      
      let assistantMessage: Message;

      if (finalAiMode === 'deep-research' && response.researchData && researchMessageId) {
        // Find the placeholder and update it with the final data
         setChats(prev => prev.map(chat => {
            if (chat.id === currentChatId) {
                const newMessages = chat.messages.map(m => {
                    if (m.id === researchMessageId) {
                         return {
                            ...m,
                            state: 'complete',
                            content: responseContent,
                            researchData: response.researchData,
                        };
                    }
                    return m;
                })
                return {...chat, messages: newMessages};
            }
            return chat;
        }));
      } else {
        assistantMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: responseContent,
        };
         setChats(prev => prev.map(chat => 
            chat.id === currentChatId ? {...chat, messages: [...chat.messages, assistantMessage]} : chat
        ));
      }
      
      if (speakMode) {
        await speak(responseContent);
      }

    } catch (error) {
      console.error("Error generating response:", error);
      toast({
        variant: "destructive",
        title: "Uh oh! Something went wrong.",
        description: "There was a problem generating a response. Please try again.",
      });
      
      setChats(prev => prev.map(chat => 
        chat.id === currentChatId 
            ? {...chat, messages: chat.messages.filter(msg => msg.id !== userMessage.id)} 
            : chat
      ));
      if (newChatCreated) {
        setActiveChatId(null);
        setChats(prev => prev.filter(c => c.id !== currentChatId));
      }

    } finally {
      setIsGenerating(false);
    }
  }, [activeChatId, speak, speakMode, toast, isCodeMode, isUncensoredMode, chats]);

  // Load chats from localStorage on initial render
  useEffect(() => {
    const savedChats = localStorage.getItem("chatHistory");
    if (savedChats) {
      try {
        const parsedChats = JSON.parse(savedChats);
        if (Array.isArray(parsedChats)) {
          setChats(parsedChats);
        }
      } catch (error) {
        console.error("Failed to parse chats from localStorage", error);
        localStorage.removeItem("chatHistory");
      }
    }
    const savedName = localStorage.getItem("winkyUserName");
    if (savedName) {
        setUserName(savedName);
    }
  }, []);

  // Save chats to localStorage whenever they change
  useEffect(() => {
    try {
      if (chats.length > 0) {
          localStorage.setItem("chatHistory", JSON.stringify(chats));
      } else if (localStorage.getItem("chatHistory")) {
          localStorage.removeItem("chatHistory");
      }
    } catch (error) {
        console.error("Failed to save chats to localStorage", error);
    }
  }, [chats]);

  const createNewChat = () => {
    setActiveChatId(null);
    setIsCodeMode(false);
    setIsUncensoredMode(false);
  }

  const activeChat = chats.find(chat => chat.id === activeChatId);

  return (
    <main className="flex w-full bg-background overflow-x-hidden h-[100dvh]">
      <div className="hidden md:flex">
         <Sidebar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
          chats={chats}
          activeChatId={activeChatId}
          onNewChat={createNewChat}
          onChatSelect={setActiveChatId}
          userName={userName}
        />
      </div>
       <div className="md:hidden">
        <Sheet open={isMobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
            <SheetContent side="left" className="p-0 w-[260px]">
             <SheetHeader>
                <SheetTitle className="sr-only">WinkyAI Menu</SheetTitle>
              </SheetHeader>
            <Sidebar
                isSidebarOpen={true} // Always open in mobile sheet view
                onToggleSidebar={() => setMobileSidebarOpen(false)}
                chats={chats}
                activeChatId={activeChatId}
                onNewChat={() => { createNewChat(); setMobileSidebarOpen(false); }}
                onChatSelect={(id) => { setActiveChatId(id); setMobileSidebarOpen(false); }}
                userName={userName}
                />
            </SheetContent>
        </Sheet>
      </div>


      <ChatView
        activeChat={activeChat}
        isGenerating={isGenerating}
        speakMode={speakMode}
        onSpeakModeChange={setSpeakMode}
        onMessageSubmit={handleMessageSubmit}
        onSpeak={(text) => speak(text)}
        onNewChat={createNewChat}
        onToggleSidebar={() => setMobileSidebarOpen(true)}
        isSidebarOpen={isSidebarOpen}
        isCodeMode={isCodeMode}
        onCodeModeChange={setIsCodeMode}
        isUncensoredMode={isUncensoredMode}
        onUncensoredModeChange={setIsUncensoredMode}
      />
    </main>
  );
}
