
"use client";

import { useState, useCallback, useEffect } from "react";
import type { ChatSession, Message } from "@/lib/types";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { useToast } from "@/hooks/use-toast";
import { Sidebar } from "@/components/winkyai/sidebar";
import { ChatView } from "@/components/winkyai/chat-view";
import { extractTextFromFile } from "@/ai/flows/extract-text-from-file";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useChat } from "@/hooks/use-chat";

export default function Home() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { toast } = useToast();
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  const {
    chats,
    activeChat,
    setActiveChatId,
    isGenerating,
    setIsGenerating,
    createNewChat,
    handleMessageSubmit: originalHandleMessageSubmit,
  } = useChat();

  const [speakMode, setSpeakMode] = useState(false);
  const [userName, setUserName] = useState("User");
  
  useEffect(() => {
    setAudio(new Audio());
    if (typeof window !== 'undefined') {
      setSidebarOpen(window.innerWidth > 768);
      const savedName = localStorage.getItem("winkyUserName");
      if (savedName) setUserName(savedName);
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
        if (error.message.includes('429')) {
            console.warn("TTS quota exceeded.");
        } else {
            console.error("Error generating speech:", error);
            toast({
                variant: "destructive",
                title: "Speech Generation Failed",
                description: "Could not generate audio for the response.",
            });
        }
    }
  }, [toast, audio]);

  const handleMessageSubmit: typeof originalHandleMessageSubmit = useCallback(async (params) => {
    const { userInput, aiMode, file, isCodeMode, isUncensoredMode } = params;

    if (!userInput && !file) return;
    setIsGenerating(true);

    let contentForAI = userInput;
    let contentForDisplay = userInput;

    if (file) {
        try {
            const { extractedText } = await extractTextFromFile({ fileDataUri: file.data });
            contentForAI = `File: ${file.name}\n\n${extractedText}\n\n${userInput || ''}`;
        } catch (error) {
            toast({ variant: "destructive", title: "File Processing Error" });
            setIsGenerating(false);
            return;
        }
    }
    
    await originalHandleMessageSubmit({ userInput: contentForDisplay, contentForAI, aiMode, file, isCodeMode, isUncensoredMode });
    // The useChat hook now manages isGenerating state internally based on the flow.

  }, [originalHandleMessageSubmit, setIsGenerating, toast]);

  useEffect(() => {
    const lastMessage = activeChat?.messages[activeChat.messages.length - 1];
    if (speakMode && lastMessage?.role === 'assistant' && lastMessage.state === 'complete' && lastMessage.content) {
      speak(lastMessage.content);
    }
  }, [activeChat?.messages, speakMode, speak]);
  
  return (
    <main className="flex w-full bg-background overflow-x-hidden h-[100dvh]">
      <div className="hidden md:flex">
         <Sidebar
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
          chats={chats}
          activeChatId={activeChat?.id || null}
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
                isSidebarOpen={true}
                onToggleSidebar={() => setMobileSidebarOpen(false)}
                chats={chats}
                activeChatId={activeChat?.id || null}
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
      />
    </main>
  );
}
