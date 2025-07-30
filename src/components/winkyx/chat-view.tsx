
"use client";

import { useState, useRef, useEffect, type FormEvent, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowUp, Camera, File, Mic, Paperclip, Search, Send, X } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ChatSession } from "@/lib/types";
import Image from "next/image";
import { acquireKnowledgeFromVoiceInput } from "@/ai/flows/acquire-knowledge-from-voice-input";
import { cn } from "@/lib/utils";

// SpeechRecognition type definition for browser compatibility
declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

const TelescopeIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M10.06 14.01l-3.05 3.05" />
      <path d="M14.01 10.06l3.05-3.05" />
      <path d="M7.01 11.05l-3.05 3.05" />
      <path d="M12.29 21.71L2.59 12a2 2 0 0 1 0-2.82l9.7-9.7a2 2 0 0 1 2.82 0l9.7 9.7a2 2 0 0 1 0 2.82l-9.7 9.7a2 2 0 0 1-2.82 0z" />
      <path d="m21.41 12.3-.53.53a2 2 0 0 1-2.83 0l-1.41-1.41a2 2 0 0 1 0-2.83l.53-.53" />
      <path d="m12.3 21.41-.53.53a2 2 0 0 1-2.83 0l-1.41-1.41a2 2 0 0 1 0-2.83l.53-.53" />
      <path d="m19.59 16.41-2.17-2.17" />
    </svg>
);

const welcomeHeadings = [
    "How can I help you today?",
    "What can I help you create?",
    "Ask me anything...",
    "Let's build something amazing.",
    "Your creative partner is here.",
    "What's on your mind?",
    "Ready to explore some ideas?",
    "Hello! How can I assist?",
    "Got a question? I've got answers.",
    "Let's get started.",
    "What are we working on today?",
    "How can I make your day better?",
    "Your wish is my command.",
    "Ready for some AI magic?",
    "Let the brainstorming begin!"
  ];

const ChatEmptyState = ({ children, heading }: { children: React.ReactNode, heading: string }) => (
    <div className="flex flex-col items-center justify-center h-full text-center px-4">
        <div className="mb-4">
        </div>
        <h1 className="text-2xl sm:text-4xl font-semibold text-gray-800 dark:text-gray-200 mb-2">
            {heading}
        </h1>
        <div className="w-full max-w-3xl mt-8">
            {children}
        </div>
    </div>
);
const InputActions = ({ handleSpecialSubmit, speakMode, onSpeakModeChange, hasContent, isGenerating, handleSendLongPressStart, handleSendLongPressEnd, handleListen, isListening, handleFileUpload, handleTakePhoto }: any) => (
    <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-1">
             <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" size="icon" variant="ghost" className="w-9 h-9 rounded-full flex-shrink-0">
                         <Paperclip className="w-5 h-5" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="mb-2">
                    <DropdownMenuItem onClick={handleTakePhoto}><Camera className="mr-2 h-4 w-4"/> Take Photo</DropdownMenuItem>
                    <DropdownMenuItem onClick={handleFileUpload}><File className="mr-2 h-4 w-4"/> Upload File</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            { (
            <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" className="text-sm font-normal" onClick={() => handleSpecialSubmit("Deep Research")}>
                    <TelescopeIcon className="mr-1 h-4 w-4"/> Deep Research
                </Button>
                <Button type="button" variant="ghost" className="text-sm font-normal" onClick={() => handleSpecialSubmit("Search")}>
                    <Search className="mr-1 h-4 w-4"/> Search
                </Button>
            </div>
            )}
        </div>

        <div className="flex items-center gap-2">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" size="icon" variant="ghost" className={`w-9 h-9 rounded-full flex-shrink-0 ${speakMode ? 'bg-muted' : ''}`} aria-label="Toggle voice mode">
                       <Mic className="h-5 w-5" />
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
                            onCheckedChange={onSpeakModeChange}
                            aria-label="Toggle automatic voice replies"
                        />
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">Replies will be spoken aloud automatically.</p>
                </DropdownMenuContent>
            </DropdownMenu>

            {hasContent ? (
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
                    <ArrowUp className="h-4 w-4" />
                </Button>
            ) : (
                <Button
                    type="button"
                    size="icon"
                    className={`w-9 h-9 rounded-full flex-shrink-0 bg-background text-foreground border hover:bg-background`}
                    onClick={handleListen}
                    disabled={isGenerating}
                    aria-label="Use microphone"
                >
                    <Image src="/voice-btn-icon.png" alt="Use microphone" width={28} height={28} />
                </Button>
            )}
        </div>
    </div>
);


const ChatInput = ({ isGenerating, handleFormSubmit, input, setInput, attachedFile, setAttachedFile, handleKeyDown, handleSendLongPressStart, handleSendLongPressEnd, handleListen, isListening, speakMode, onSpeakModeChange, handleSpecialSubmit }: any) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);
    const hasContent = input.trim().length > 0 || attachedFile;
    
    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
        textarea.style.height = "auto";
        const scrollHeight = textarea.scrollHeight;
        const maxHeight = 200; 
        textarea.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
        }
    }, [input]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (loadEvent) => {
                setAttachedFile({
                    data: loadEvent.target?.result as string,
                    type: file.type,
                    name: file.name,
                });
            };
            reader.readAsDataURL(file);
        }
         // Reset file input value to allow selecting the same file again
        if(e.target) e.target.value = '';
    }

    const handleTakePhoto = () => photoInputRef.current?.click();
    const handleFileUpload = () => fileInputRef.current?.click();
    

    return (
        <div className="relative w-full max-w-3xl mx-auto">
           <form
           onSubmit={handleFormSubmit}
           className="premium-border-form flex flex-col gap-2 p-3 shadow-lg"
           >
                {attachedFile && (
                    <div className="relative mb-2 p-2 bg-muted/50 rounded-lg max-w-sm">
                        <div className="flex items-center gap-3">
                            {attachedFile.type.startsWith('image/') ? (
                                <Image src={attachedFile.data} alt="File preview" width={60} height={60} className="rounded-md object-cover"/>
                            ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-md bg-background">
                                    <File className="h-8 w-8 text-muted-foreground"/>
                                </div>
                            )}
                            <div className="truncate">
                                <p className="text-sm font-medium truncate">{attachedFile.name}</p>
                                <p className="text-xs text-muted-foreground">{Math.round(atob(attachedFile.data.split(',')[1]).length / 1024)} KB</p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-background hover:bg-muted"
                            onClick={() => setAttachedFile(null)}
                        >
                            <X className="w-4 h-4"/>
                        </Button>
                    </div>
                )}
               <textarea
                   ref={textareaRef}
                   value={input}
                   onChange={(e) => setInput(e.target.value)}
                   onKeyDown={handleKeyDown}
                   placeholder="Message WinkyX..."
                   className="w-full max-h-48 flex-1 resize-none bg-transparent focus:outline-none text-base pl-2"
                   rows={1}
                   disabled={isGenerating}
                   aria-label="Message WinkyX..."
               />
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*,application/pdf" />
                <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
               <InputActions 
                handleSpecialSubmit={handleSpecialSubmit}
                speakMode={speakMode}
                onSpeakModeChange={onSpeakModeChange}
                hasContent={hasContent}
                isGenerating={isGenerating}
                handleSendLongPressStart={handleSendLongPressStart}
                handleSendLongPressEnd={handleSendLongPressEnd}
                handleListen={handleListen}
                isListening={isListening}
                handleFileUpload={handleFileUpload}
                handleTakePhoto={handleTakePhoto}
               />
           </form>
       </div>
    )
}

type ChatViewProps = {
    activeChat: ChatSession | undefined;
    isGenerating: boolean;
    speakMode: boolean;
    onSpeakModeChange: (value: boolean) => void;
    onMessageSubmit: (params: { userInput: string, ultraMode?: boolean, file?: { data: string, type: string, name: string} }) => Promise<void>;
    onSpeak: (text: string) => Promise<void>;
    onNewChat: () => void;
}

export function ChatView({ activeChat, isGenerating, speakMode, onSpeakModeChange, onMessageSubmit, onSpeak, onNewChat }: ChatViewProps) {
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();
  const [welcomeHeading, setWelcomeHeading] = useState(welcomeHeadings[0]);
  const [attachedFile, setAttachedFile] = useState<{data: string, type: string, name: string} | null>(null);

  useEffect(() => {
    setWelcomeHeading(welcomeHeadings[Math.floor(Math.random() * welcomeHeadings.length)]);
  }, []);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  const recognitionRef = useRef<any>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout>();

  const handleSubmit = useCallback(async (userInput: string, ultraMode = false) => {
    if (!userInput && !attachedFile) return;

    setInput("");
    setAttachedFile(null);
    await onMessageSubmit({ userInput, ultraMode, file: attachedFile });
  }, [onMessageSubmit, attachedFile]);

  const handleSpecialSubmit = async (query: string) => {
    await onMessageSubmit({ userInput: query, ultraMode: query === "Deep Research" });
  }

  const handleRegenerate = useCallback(() => {
    if (!activeChat || activeChat.messages.length === 0) return;

    const lastUserMessage = [...activeChat.messages].reverse().find(m => m.role === 'user');
    
    if (lastUserMessage) {
        onMessageSubmit({ userInput: lastUserMessage.content, ultraMode: false });
    } else {
        toast({
            variant: "destructive",
            title: "Cannot regenerate",
            description: "No previous user message found to regenerate a response from.",
        });
    }
  }, [activeChat, onMessageSubmit, toast]);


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
        handleSubmit(transcript);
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
    e.preventDefault();
    handleSubmit(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && (input.trim() || attachedFile)) {
        handleFormSubmit(e as any);
      }
    }
  };

  const handleSendLongPressStart = () => {
    longPressTimerRef.current = setTimeout(() => {
        toast({ title: "Deep Research Mode Activated", description: "Your next message will use enhanced search." });
        handleSubmit(input, true);
    }, 700); // 700ms for long press
  };

  const handleSendLongPressEnd = () => {
    if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
    }
  };

  // Scroll to the bottom of the chat on new messages
  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeChat?.messages]);

  const chatInputProps = {
    isGenerating,
    handleFormSubmit,
    input,
    setInput,
    attachedFile,
    setAttachedFile,
    handleKeyDown,
    handleSendLongPressStart,
    handleSendLongPressEnd,
    handleListen,
    isListening,
    speakMode,
    onSpeakModeChange,
    handleSpecialSubmit,
  };
  

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden bg-white dark:bg-gray-800">
        <header className="p-2 flex items-center justify-between">
            <h1 className="font-semibold text-lg">{activeChat?.name || 'WinkyX'}</h1>
            <Button variant="ghost" size="icon" onClick={onNewChat}>
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" className="fill-foreground"><path d="M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z"/></svg>
            </Button>
        </header>

        <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4">
          {!activeChat ? (
            <ChatEmptyState heading={welcomeHeading}>
                <ChatInput {...chatInputProps} />
            </ChatEmptyState>
          ) : (
            <>
                <div className="max-w-none">
                {activeChat.messages.map((message) => (
                    <ChatMessage 
                        key={message.id} 
                        message={message} 
                        onSpeak={() => onSpeak(message.content)}
                        onRegenerate={handleRegenerate}
                    />
                ))}
                </div>
                 {isGenerating && (
                    <ChatMessage message={{id: 'thinking', role: 'assistant', content: ''}} onSpeak={() => {}} onRegenerate={() => {}}>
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
        
         {activeChat && (
            <div className="px-4 pb-4 md:pb-6 sticky bottom-0 bg-gradient-to-t from-background via-background/80 to-transparent">
                <ChatInput {...chatInputProps} />
            </div>
         )}
      </div>
  );
}
