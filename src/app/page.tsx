
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/winkyx/sidebar";
import { ChatView } from "@/components/winkyx/chat-view";
import type { ChatSession, Message } from "@/lib/types";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [isSidebarOpen, setSidebarOpen] = useState(true);

  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [speakMode, setSpeakMode] = useState(false);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);

  const speak = useCallback(async (text: string) => {
    if (!text) return;
    try {
      const { audioDataUri } = await textToSpeech({ textToSpeak: text });
      if (audioRef.current && audioDataUri) {
        audioRef.current.src = audioDataUri;
        audioRef.current.play().catch(e => console.error("Audio playback failed:", e));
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
  }, [toast]);

  const handleMessageSubmit = useCallback(async ({ userInput, ultraMode = false }: { userInput: string; ultraMode?: boolean }) => {
    if (!userInput) return;

    setIsGenerating(true);

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userInput,
    };

    let currentChatId = activeChatId;
    let newChatCreated = false;

    if (!currentChatId) {
        const newChat: ChatSession = {
            id: crypto.randomUUID(),
            name: userInput.split(' ').slice(0, 5).join(' '),
            messages: [userMessage],
        };
        setChats(prev => [newChat, ...prev]);
        setActiveChatId(newChat.id);
        currentChatId = newChat.id;
        newChatCreated = true;
    } else {
        setChats(prev => prev.map(chat => 
            chat.id === currentChatId ? {...chat, messages: [...chat.messages, userMessage]} : chat
        ));
    }

    try {
      const chatHistoryForApi = (newChatCreated 
        ? [] 
        : chats.find(c => c.id === currentChatId)?.messages.slice(-10) || []
      ).map(m => ({role: m.role as 'user' | 'assistant', content: m.content}));

      const { smartResponse } = await generateSmartResponse({
          voiceTranscription: userInput,
          ultraMode,
          chatHistory: chatHistoryForApi,
      });
      const responseContent = smartResponse;
      
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: responseContent,
      };
      
      await Promise.all([
        speakMode ? speak(responseContent) : Promise.resolve(),
        (() => {
             setChats(prev => prev.map(chat => 
                chat.id === currentChatId ? {...chat, messages: [...chat.messages, assistantMessage]} : chat
            ));
        })()
      ]);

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
  }, [activeChatId, chats, speak, speakMode, toast]);

  // Load chats from localStorage on initial render
  useEffect(() => {
    const savedChats = localStorage.getItem("chatHistory");
    if (savedChats) {
      setChats(JSON.parse(savedChats));
    }
  }, []);

  // Save chats to localStorage whenever they change
  useEffect(() => {
    if (chats.length > 0) {
        localStorage.setItem("chatHistory", JSON.stringify(chats));
    } else {
        localStorage.removeItem("chatHistory");
    }
  }, [chats]);

  const createNewChat = () => {
    setActiveChatId(null);
  }

  const activeChat = chats.find(chat => chat.id === activeChatId);

  return (
    <main className="flex h-screen w-full overflow-hidden">
        <audio ref={audioRef} className="hidden" />
        <Sidebar
            isSidebarOpen={isSidebarOpen}
            onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
            chats={chats}
            activeChatId={activeChatId}
            onNewChat={createNewChat}
            onChatSelect={setActiveChatId}
        />
        <div className="flex flex-col flex-1 h-full overflow-hidden">
            <ChatView
                activeChat={activeChat}
                isGenerating={isGenerating}
                speakMode={speakMode}
                onSpeakModeChange={setSpeakMode}
                onMessageSubmit={handleMessageSubmit}
                onSpeak={speak}
                onNewChat={createNewChat}
                onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
            />
        </div>
    </main>
  );
}
