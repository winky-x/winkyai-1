
"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { Send, Mic, Speaker, Menu, Plus, Camera, Upload, Search, Sparkles } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import ReactMarkdown from 'react-markdown';
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { WinkyXAvatar } from "@/components/winkyx/winky-x-avatar";
import Image from 'next/image';
import { z } from "zod";

const VoiceOptions = z.enum(['Algenib', 'Achernar']);
export type VoiceOption = z.infer<typeof VoiceOptions>;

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

export default function Home() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>('Algenib');
  const [voiceMode, setVoiceMode] = useState(true);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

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
    }
  }, [chats]);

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
      textarea.style.height = `${scrollHeight}px`;
    }
  }, [input]);

  const speak = async (text: string) => {
    if (!text || !voiceMode) return;
    try {
      const { audioDataUri } = await textToSpeech({ textToSpeak: text, voice: selectedVoice });
      if (audioRef.current && audioDataUri) {
        audioRef.current.src = audioDataUri;
        audioRef.current.play().catch(e => console.error("Audio playback failed:", e));
      }
    } catch (error) {
        console.error("Error generating speech:", error);
        toast({
            variant: "destructive",
            title: "Speech Generation Failed",
            description: "Could not generate audio for the response.",
        });
    }
  };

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
        handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>, transcript);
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
  }, [toast]);
  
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

  const createNewChat = () => {
    setActiveChatId(null);
  }

  const handleQuickCommand = (command: string) => {
    setInput(command);
    handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>, command);
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>, customInput?: string) => {
    e.preventDefault();
    const userInput = customInput || input.trim();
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
          ultraMode: false,
          chatHistory: chatHistoryForApi,
      });
      const responseContent = smartResponse;
      
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: responseContent,
      };
      
      await Promise.all([
        speak(responseContent),
        (async () => {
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
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && input.trim()) {
        handleSubmit(e as any);
      }
    }
  };

  const Sidebar = () => (
    <Sheet>
        <SheetTrigger asChild>
             <Button variant="ghost" size="icon" className="absolute top-4 left-4 md:hidden">
                <Menu className="h-6 w-6" />
            </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-full sm:w-80 p-0">
             <div className="flex h-full flex-col bg-background">
                <SheetHeader className="p-4 border-b">
                     <SheetTitle className="flex items-center justify-between">
                        Chat History
                        <Button variant="ghost" size="icon" onClick={createNewChat}>
                            <Plus />
                        </Button>
                    </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto">
                    {chats.map(chat => (
                        <button key={chat.id} onClick={() => setActiveChatId(chat.id)} className={`block w-full text-left px-4 py-3 text-sm truncate ${activeChatId === chat.id ? 'bg-muted' : 'hover:bg-muted/50'}`}>
                            {chat.name}
                        </button>
                    ))}
                </div>
            </div>
        </SheetContent>
    </Sheet>
  )

  const InputActions = () => (
    <div className="flex items-center gap-1">
        {input.trim() ? (
            <Button
                type="submit"
                size="icon"
                className="w-9 h-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0"
                disabled={isGenerating}
                aria-label="Send message"
            >
                <Send className="h-5 w-5" />
            </Button>
        ) : (
            <>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className={`w-9 h-9 rounded-full flex-shrink-0 ${isListening ? 'listening-pulse bg-destructive text-destructive-foreground' : ''}`}
                    onClick={handleListen}
                    disabled={isGenerating}
                    aria-label="Use microphone"
                >
                    <Mic className="h-5 w-5" />
                </Button>
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className={`w-9 h-9 rounded-full flex-shrink-0 ${voiceMode ? 'bg-muted' : ''}`}
                            disabled={isGenerating}
                            aria-label="Toggle voice mode"
                        >
                            <Speaker className="h-5 w-5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => setVoiceMode(!voiceMode)}>
                            {voiceMode ? "Disable Voice Mode" : "Enable Voice Mode"}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </>
        )}
    </div>
);


  return (
    <div className="flex h-screen bg-background text-foreground font-sans">
      <audio ref={audioRef} className="hidden" />
      
      <aside className="hidden md:flex md:flex-col md:w-80 border-r bg-muted/30">
         <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-lg font-semibold">Chat History</h2>
            <Button variant="ghost" size="icon" onClick={createNewChat}>
                <Plus />
            </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
             {chats.map(chat => (
                <button key={chat.id} onClick={() => setActiveChatId(chat.id)} className={`block w-full text-left px-4 py-3 text-sm truncate ${activeChatId === chat.id ? 'bg-secondary' : 'hover:bg-secondary/50'}`}>
                    {chat.name}
                </button>
            ))}
        </div>
      </aside>

      <div className="flex-1 flex flex-col relative">
        <header className="p-4 border-b md:hidden">
            <Sidebar />
            <h1 className="text-center font-semibold text-lg">WinkyX</h1>
        </header>
        
        <main
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto p-4"
        >
          {!activeChat ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <WinkyXAvatar />
              <h1 className="text-2xl font-semibold mt-4">How can I help you today?</h1>
            </div>
          ) : (
            <div>
              {activeChat.messages.map((message) => (
                 <ChatMessage key={message.id} message={message}>
                    <div className="relative group">
                      {message.role === 'assistant' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="absolute -top-2 -right-2 w-7 h-7 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => speak(message.content)}
                        >
                          <Speaker className="w-4 h-4" />
                        </Button>
                      )}
                      <ReactMarkdown
                          components={{
                              h1: ({node, ...props}) => <h1 className="text-2xl font-bold my-4" {...props} />,
                              h2: ({node, ...props}) => <h2 className="text-xl font-bold my-3" {...props} />,
                              p: ({node, ...props}) => <p className="whitespace-pre-wrap leading-relaxed my-2" {...props} />,
                              code: ({node, inline, className, children, ...props}) => {
                                return !inline ? (
                                  <div className="my-4 rounded-md bg-muted/50 border">
                                    <pre className="p-3 overflow-x-auto"><code className={className} {...props}>{children}</code></pre>
                                  </div>
                                ) : (
                                  <code className="bg-muted/50 px-1.5 py-0.5 rounded-sm font-mono text-sm" {...props}>{children}</code>
                                )
                              }
                          }}
                      >
                          {message.content}
                      </ReactMarkdown>
                    </div>
                </ChatMessage>
              ))}
            </div>
          )}
          {isGenerating && activeChatId && (
             <ChatMessage message={{id: 'thinking', role: 'assistant', content: ''}}>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-foreground rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                    <div className="w-2 h-2 bg-foreground rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                    <div className="w-2 h-2 bg-foreground rounded-full animate-pulse"></div>
                </div>
             </ChatMessage>
          )}
        </main>
        
        <div className="w-full px-4 pb-4">
          <div className="relative w-full max-w-3xl mx-auto">
            {!activeChat && (
              <div className="flex justify-center gap-2 mb-2">
                <Button variant="outline" onClick={() => handleQuickCommand('!search ')}>
                  <Search className="mr-2" /> Search the web
                </Button>
                 <Button variant="outline" onClick={() => handleQuickCommand('!summarize ')}>
                  <Sparkles className="mr-2" /> Deep Research
                </Button>
              </div>
            )}
            <form
              onSubmit={handleSubmit}
              className="flex items-end gap-2 p-3 rounded-2xl border bg-card shadow-lg"
            >
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                     <Button type="button" size="icon" variant="ghost" className="w-9 h-9 rounded-full flex-shrink-0">
                      <Plus />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem>
                      <Upload className="mr-2" /> Upload Image
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Camera className="mr-2" /> Take Photo
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                     <Button type="button" size="icon" variant="ghost" className="w-9 h-9 rounded-full flex-shrink-0">
                      <Sparkles />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => handleQuickCommand('!search ')}>
                        <Search className="mr-2" /> Search
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleQuickCommand('!summarize ')}>
                        <Sparkles className="mr-2" /> Deep Research
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything..."
                  className="w-full max-h-48 resize-none bg-transparent focus:outline-none text-base p-2"
                  rows={1}
                  disabled={isGenerating}
                  aria-label="Your message"
                />
                <InputActions />
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

    