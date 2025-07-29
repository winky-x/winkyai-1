
"use client";

import { useState, useRef, useEffect, type FormEvent, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import Image from "next/image";
import { Send, Mic, Plus, Settings, Camera, Search, BrainCircuit, File, Speaker, X } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { WinkyXAvatar } from "@/components/winkyx/winky-x-avatar";
import { UserAvatar } from "@/components/winkyx/user-avatar";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type ChatSession = {
    id: string;
    name: string;
    messages: Message[];
}

// SpeechRecognition type definition for browser compatibility
declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

const ChatEmptyState = () => (
    <div className="flex flex-col items-center justify-center h-full text-center px-4">
        <div className="mb-4">
            <WinkyXAvatar size="lg"/>
        </div>
        <h1 className="text-2xl sm:text-4xl font-semibold text-gray-800 dark:text-gray-200 mb-2">
            How can I help you today?
        </h1>
    </div>
);


export default function Home() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakMode, setSpeakMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  const longPressTimerRef = useRef<NodeJS.Timeout>();
  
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

  const handleSubmit = useCallback(async (e: FormEvent<HTMLFormElement> | { preventDefault: () => void }, { voiceTranscription, ultraMode = false }: { voiceTranscription: string; ultraMode?: boolean }) => {
    e.preventDefault();
    const userInput = voiceTranscription.trim();
    if (!userInput) return;

    setInput("");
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
      
      // Run TTS and UI update in parallel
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
        description:
          "There was a problem generating a response. Please try again.",
      });
      
      // Rollback the user message on failure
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

    // Setup SpeechRecognition
    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
          const recognition = new window.webkitSpeechRecognition();
          recognition.continuous = false;
          recognition.interimResults = false;
          recognition.lang = 'en-US';
    
          recognition.onstart = () => setIsListening(true);
          recognition.onend = () => setIsListening(false);
          recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;
            setInput(transcript);
            handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>, {voiceTranscription: transcript, ultraMode: false});
          };
          recognition.onerror = (event: any) => {
            console.error("Speech recognition error:", event.error);
            toast({
                variant: "destructive",
                title: "Speech Recognition Error",
                description: `An error occurred: ${event.error}. Please ensure microphone permissions are granted.`,
            });
            setIsListening(false);
          };
          recognitionRef.current = recognition;
        } else {
            console.warn("SpeechRecognition not supported in this browser.");
        }
      }, [toast, handleSubmit]);

  const handleListen = () => {
    if (!recognitionRef.current) {
        toast({
            title: "Browser Not Supported",
            description: "Your browser does not support the Web Speech API. Please try Chrome or Safari.",
        });
        return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
  };


  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    handleSubmit(e, { voiceTranscription: input });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && input.trim()) {
        handleFormSubmit(e as any);
      }
    }
  };

  const handleSendLongPressStart = () => {
    longPressTimerRef.current = setTimeout(() => {
        toast({ title: "Deep Research Mode Activated", description: "Your next message will use enhanced search." });
        handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>, { voiceTranscription: input, ultraMode: true });
    }, 700); // 700ms for long press
  };

  const handleSendLongPressEnd = () => {
    if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
    }
  };

  // Load chats from localStorage on initial render
  useEffect(() => {
    const savedChats = localStorage.getItem("chatHistory");
    if (savedChats) {
      setChats(JSON.parse(savedChats));
    }
    const savedSidebarStatus = localStorage.getItem("sidebarOpen");
    if (savedSidebarStatus) {
      setIsSidebarOpen(JSON.parse(savedSidebarStatus));
    }
  }, []);

  // Save chats to localStorage whenever they change
  useEffect(() => {
    if (chats.length > 0) {
        localStorage.setItem("chatHistory", JSON.stringify(chats));
    }
    localStorage.setItem("sidebarOpen", JSON.stringify(isSidebarOpen));
  }, [chats, isSidebarOpen]);

  const activeChat = chats.find(chat => chat.id === activeChatId);

  // Scroll to the bottom of the chat on new messages
  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeChat?.messages]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      const scrollHeight = textarea.scrollHeight;
      // Max height to prevent infinite growth
      const maxHeight = 200; 
      textarea.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
    }
  }, [input]);
  
  const createNewChat = () => {
    setActiveChatId(null);
  }

  const MobileSidebar = () => (
    <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetTrigger asChild>
             <Button variant="ghost" size="icon" className="md:hidden">
                <Image src="/logo.png" alt="WinkyX Logo" width={24} height={24} />
            </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-full sm:w-80 p-0">
             <div className="flex h-full flex-col bg-background">
                <SheetHeader className="p-4 border-b">
                     <SheetTitle className="flex items-center justify-between">
                        WinkyX
                        <Button variant="ghost" size="icon" onClick={() => { createNewChat(); setIsSidebarOpen(false); }}>
                            <Plus />
                        </Button>
                    </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                    {chats.map(chat => (
                        <button key={chat.id} onClick={() => { setActiveChatId(chat.id); setIsSidebarOpen(false); }} className={`block w-full text-left px-4 py-3 text-sm truncate ${activeChatId === chat.id ? 'bg-muted' : 'hover:bg-muted/50'}`}>
                            {chat.name}
                        </button>
                    ))}
                </div>
            </div>
        </SheetContent>
    </Sheet>
  )

  const InputActions = () => {
    const hasText = input.trim().length > 0;
    
    return (
        <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="ghost" className="w-9 h-9 rounded-full flex-shrink-0">
                            <Plus className="h-5 w-5"/>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="mb-2">
                        <DropdownMenuItem><Camera className="mr-2 h-4 w-4"/> Take Photo</DropdownMenuItem>
                        <DropdownMenuItem><File className="mr-2 h-4 w-4"/> Upload File</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                {!hasText && !activeChatId && (
                <>
                    <Button type="button" variant="outline" className="text-sm font-normal" onClick={() => handleSubmit({ preventDefault: () => {} } as FormEvent, { voiceTranscription: "Deep Research", ultraMode: true })}>
                        <BrainCircuit className="mr-2 h-4 w-4"/> Deep Research
                    </Button>
                    <Button type="button" variant="outline" className="text-sm font-normal" onClick={() => handleSubmit({ preventDefault: () => {} } as FormEvent, { voiceTranscription: "Search", ultraMode: false })}>
                        <Search className="mr-2 h-4 w-4"/> Search
                    </Button>
                </>
               )}
            </div>

            <div className="flex items-center gap-2">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="ghost" className={`w-9 h-9 rounded-full flex-shrink-0 ${speakMode ? 'bg-muted' : ''}`} aria-label="Toggle voice mode">
                            <Speaker className="h-5 w-5"/>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="mb-2 w-64 p-4">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="speak-mode" className="font-medium">
                                Speak Mode
                            </Label>
                            <Switch
                                id="speak-mode"
                                checked={speakMode}
                                onCheckedChange={setSpeakMode}
                                aria-label="Toggle automatic voice replies"
                            />
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">Replies will be spoken aloud automatically.</p>
                    </DropdownMenuContent>
                </DropdownMenu>

                {hasText ? (
                     <Button
                        type="submit"
                        size="icon"
                        className="w-9 h-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0"
                        disabled={isGenerating}
                        aria-label="Send message"
                        onMouseDown={handleSendLongPressStart}
                        onMouseUp={handleSendLongPressEnd}
                        onTouchStart={handleSendLongPressStart}
                        onTouchEnd={handleSendLongPressEnd}
                    >
                        <Send className="h-4 w-4" />
                    </Button>
                ) : (
                    <Button
                        type="button"
                        size="icon"
                        className={`w-9 h-9 rounded-full flex-shrink-0 bg-background text-foreground border ${isListening ? 'listening-pulse' : ''}`}
                        onClick={handleListen}
                        disabled={isGenerating}
                        aria-label="Use microphone"
                    >
                        <Mic className="h-5 w-5" />
                    </Button>
                )}
            </div>
        </div>
    );
  };


  return (
    <div className="flex h-screen bg-background text-foreground font-sans">
      <audio ref={audioRef} className="hidden" />
      
       <aside
            className={cn(
                "hidden md:flex flex-col border-r bg-background transition-all duration-300 ease-in-out",
                isSidebarOpen ? "w-80" : "w-20"
        )}>
         <div className="p-4 flex items-center justify-between">
            <div className={cn("flex items-center gap-2", !isSidebarOpen && "justify-center w-full")}>
                 <button onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                    <Image src="/logo.png" alt="WinkyX Logo" width={24} height={24} />
                </button>
            </div>
             {isSidebarOpen && (
                <Button variant="ghost" size="icon" onClick={createNewChat}>
                    <Plus />
                </Button>
            )}
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            <button
                onClick={createNewChat}
                className={cn(
                    'flex items-center w-full text-left px-3 py-2 text-sm truncate rounded-md gap-2',
                    'hover:bg-muted',
                    !isSidebarOpen && "justify-center"
                )}
            >
                <Plus className="w-4 h-4"/>
                {isSidebarOpen && 'New Chat'}
            </button>
            <button
                className={cn(
                    'flex items-center w-full text-left px-3 py-2 text-sm truncate rounded-md gap-2',
                    'hover:bg-muted',
                    !isSidebarOpen && "justify-center"
                )}
            >
                <Search className="w-4 h-4"/>
                {isSidebarOpen && 'Search'}
             </button>

             {isSidebarOpen && <div className="border-b mx-2 my-4"></div>}
             {isSidebarOpen && <span className="px-3 text-xs font-semibold text-muted-foreground">Chats</span>}

            {isSidebarOpen ? (
                chats.map(chat => (
                    <button
                        key={chat.id}
                        onClick={() => setActiveChatId(chat.id)}
                        className={cn(
                            'block w-full text-left px-3 py-2 text-sm truncate rounded-md',
                            activeChatId === chat.id ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-muted'
                        )}
                    >
                        {chat.name}
                    </button>
                ))
            ) : (
                chats.map(chat => (
                    <button key={chat.id} onClick={() => setActiveChatId(chat.id)} className="p-2 rounded-full hover:bg-muted mx-auto block">
                        <WinkyXAvatar size="sm" />
                    </button>
                ))
            )}
        </div>
        <div className="border-t p-4">
             <div className={cn("flex items-center gap-3", !isSidebarOpen && "justify-center")}>
                <UserAvatar />
                {isSidebarOpen && (
                    <div className="flex flex-col">
                        <span className="text-sm font-semibold">User</span>
                    </div>
                )}
            </div>
        </div>
      </aside>

      <div className={cn("flex-1 flex flex-col transition-all duration-300 ease-in-out")}>
        <header className="p-2 border-b flex items-center justify-between md:hidden">
            <MobileSidebar />
            <h1 className="font-semibold text-lg">WinkyX</h1>
            <Button variant="ghost" size="icon" onClick={createNewChat}>
                <Plus />
            </Button>
        </header>

        
        <main
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto p-4"
        >
          {!activeChat ? (
            <ChatEmptyState />
          ) : (
            <>
                <div className="prose prose-sm dark:prose-invert max-w-none">
                {activeChat.messages.map((message) => (
                    <ChatMessage key={message.id} message={message} onSpeak={() => speak(message.content)} />
                ))}
                </div>
                 {isGenerating && activeChatId && (
                    <ChatMessage message={{id: 'thinking', role: 'assistant', content: ''}}>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-foreground rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                            <div className="w-2 h-2 bg-foreground rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                            <div className="w-2 h-2 bg-foreground rounded-full animate-pulse"></div>
                        </div>
                    </ChatMessage>
                )}
            </>
          )}
        </main>
        
        <div className="px-4 pb-4 md:pb-6 sticky bottom-0 bg-gradient-to-t from-background via-background/80 to-transparent">
            <div className="relative w-full max-w-3xl mx-auto">
                <form
                onSubmit={handleFormSubmit}
                className="flex flex-col gap-2 p-3 rounded-2xl border bg-card shadow-lg"
                >
                    <textarea
                        ref={textareaRef}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Message WinkyX..."
                        className="w-full max-h-48 flex-1 resize-none bg-transparent focus:outline-none text-base p-0"
                        rows={1}
                        disabled={isGenerating}
                        aria-label="Message WinkyX..."
                    />
                    <InputActions />
                </form>
            </div>
        </div>
      </div>
    </div>
  );
}
