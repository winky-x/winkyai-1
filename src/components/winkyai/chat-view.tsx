
"use client";

import { useState, useRef, useEffect, type FormEvent, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowUp, Camera, File, Menu, Mic, Paperclip, Search, Telescope, X, Wrench, Code2, ShieldOff } from "lucide-react";
import { ChatMessage } from "@/components/winkyai/chat-message";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ChatSession, AIMode } from "@/lib/types";
import Image from "next/image";
import { FilePreview } from "./file-preview";
import { Badge } from "../ui/badge";
import useVisualViewportResize from "@/hooks/use-visual-viewport-resize";
import { TooltipWrapper } from "./tooltip-wrapper";

// SpeechRecognition type definition for browser compatibility
declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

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
    <div className="flex flex-col items-center justify-center h-full text-center p-4">
        <div className="flex flex-col items-center justify-center gap-8">
            <h1 className="text-2xl sm:text-4xl font-semibold text-gray-800 dark:text-gray-200">
                {heading}
            </h1>
            <div className="w-full max-w-3xl">
                {children}
            </div>
        </div>
    </div>
);

const InputActions = ({ aiMode, setAiMode, speakMode, onSpeakModeChange, hasContent, isGenerating, handleSendLongPressStart, handleSendLongPressEnd, handleListen, isListening, handleFileUpload, handleTakePhoto, isCodeMode, onCodeModeChange, isUncensoredMode, onUncensoredModeChange }: any) => (
    <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-1">
             <TooltipWrapper text="Attach File">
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
             </TooltipWrapper>

            <div className="flex items-center">
                <TooltipWrapper text="Tools & Modes">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                             <Button type="button" variant="ghost" className="text-sm font-normal gap-2 px-3">
                                <Wrench className="w-4 h-4" /> Tools
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => setAiMode("deep-research")} disabled={isCodeMode || isUncensoredMode}>
                                <Telescope className="mr-2 h-4 w-4" /> Deep Research
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setAiMode("search")} disabled={isCodeMode || isUncensoredMode}>
                                <Search className="mr-2 h-4 w-4" /> Search
                            </DropdownMenuItem>
                             <DropdownMenuSeparator />
                             <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                <div className="flex items-center justify-between w-full">
                                    <Label htmlFor="code-mode-switch" className="flex items-center gap-2 cursor-pointer pr-4">
                                        <Code2 className="w-4 h-4" />
                                        Code Mode
                                    </Label>
                                    <Switch
                                        id="code-mode-switch"
                                        checked={isCodeMode}
                                        onCheckedChange={(checked) => { onCodeModeChange(checked); if (checked) onUncensoredModeChange(false); }}
                                    />
                                </div>
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                                 <div className="flex items-center justify-between w-full">
                                    <Label htmlFor="uncensored-mode-switch" className="flex items-center gap-2 cursor-pointer pr-4">
                                         <ShieldOff className="w-4 h-4" />
                                         Uncensored Mode
                                    </Label>
                                    <Switch
                                        id="uncensored-mode-switch"
                                        checked={isUncensoredMode}
                                        onCheckedChange={(checked) => { onUncensoredModeChange(checked); if (checked) onCodeModeChange(false); }}
                                    />
                                </div>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </TooltipWrapper>
            </div>
        </div>

        <div className="flex items-center gap-2">
           <TooltipWrapper text="Voice Settings">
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
           </TooltipWrapper>

            {hasContent ? (
                <TooltipWrapper text="Send Message">
                     <Button
                        type="submit"
                        size="icon"
                        className="w-9 h-9 rounded-full bg-primary text-primary-foreground active:bg-primary/90 flex-shrink-0"
                        disabled={isGenerating}
                        aria-label="Send message"
                        onMouseDown={handleSendLongPressStart}
                        onMouseUp={handleSendLongPressEnd}
                        onTouchStart={handleSendLongPressStart}
                        onTouchEnd={handleSendLongPressEnd}
                    >
                        <ArrowUp className="h-4 w-4" />
                    </Button>
                </TooltipWrapper>
            ) : (
                <TooltipWrapper text="Start Voice Input">
                    <Button
                        type="button"
                        size="icon"
                        className={`w-9 h-9 rounded-full flex-shrink-0 bg-background text-foreground border active:bg-background ${isListening ? 'listening-pulse' : ''}`}
                        onClick={handleListen}
                        disabled={isGenerating}
                        aria-label="Use microphone"
                    >
                        <Image src="/voice-btn-icon.png" alt="Use microphone" width={28} height={28} />
                    </Button>
                </TooltipWrapper>
            )}
        </div>
    </div>
);

const ChatInput = ({ isGenerating, handleFormSubmit, input, setInput, attachedFile, setAttachedFile, handleKeyDown, handleSendLongPressStart, handleSendLongPressEnd, handleListen, isListening, speakMode, onSpeakModeChange, aiMode, setAiMode, isCodeMode, onCodeModeChange, isUncensoredMode, onUncensoredModeChange }: any) => {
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
    
    const getBadgeContent = (mode: AIMode) => {
        switch (mode) {
            case 'deep-research':
                return <><Telescope className="mr-2"/> Deep Research Mode</>;
            case 'search':
                return <><Search className="mr-2"/> Search Mode</>;
            case 'code':
                return <><Code2 className="mr-2"/> Code Mode</>;
            case 'uncensored':
                return <><ShieldOff className="mr-2"/> Uncensored Mode</>;
            default:
                return null;
        }
    }
    
    const activeBadgeMode = isCodeMode ? 'code' : isUncensoredMode ? 'uncensored' : aiMode;

    return (
        <div className="relative w-full max-w-3xl mx-auto">
           <form
           onSubmit={handleFormSubmit}
           className="premium-border-form flex flex-col gap-2 p-3 shadow-lg"
           >
               {activeBadgeMode && (aiMode === 'deep-research' || aiMode === 'search') && (
                <div className="flex items-center justify-between p-1">
                    <Badge variant="secondary" className="capitalize">
                         {getBadgeContent(activeBadgeMode)}
                    </Badge>
                     <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="w-6 h-6 rounded-full"
                        onClick={() => setAiMode(null)}
                    >
                        <X className="w-4 h-4"/>
                    </Button>
                </div>
               )}
                {attachedFile && (
                    <div className="relative mb-2 p-2 bg-muted/50 rounded-lg max-w-fit">
                        <FilePreview file={attachedFile} />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-background active:bg-muted"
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
                   placeholder="Message WinkyAI..."
                   className="w-full max-h-48 flex-1 resize-none bg-transparent focus:outline-none text-base pl-2"
                   rows={1}
                   disabled={isGenerating}
                   aria-label="Message WinkyAI..."
               />
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*,application/pdf" />
                <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
               <InputActions 
                aiMode={aiMode}
                setAiMode={setAiMode}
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
                isCodeMode={isCodeMode}
                onCodeModeChange={onCodeModeChange}
                isUncensoredMode={isUncensoredMode}
                onUncensoredModeChange={onUncensoredModeChange}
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
    onMessageSubmit: (params: { userInput: string, aiMode: AIMode | null, file?: { data: string, type: string, name: string} }) => Promise<void>;
    onSpeak: (text: string) => Promise<void>;
    onNewChat: () => void;
    onToggleSidebar: () => void;
    isSidebarOpen: boolean;
    isCodeMode: boolean;
    onCodeModeChange: (value: boolean) => void;
    isUncensoredMode: boolean;
    onUncensoredModeChange: (value: boolean) => void;
}

export function ChatView({ 
    activeChat, 
    isGenerating, 
    speakMode, 
    onSpeakModeChange, 
    onMessageSubmit, 
    onSpeak, 
    onNewChat, 
    onToggleSidebar, 
    isSidebarOpen,
    isCodeMode,
    onCodeModeChange,
    isUncensoredMode,
    onUncensoredModeChange
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();
  const [welcomeHeading, setWelcomeHeading] = useState(welcomeHeadings[0]);
  const [attachedFile, setAttachedFile] = useState<{data: string, type: string, name: string} | null>(null);
  const [aiMode, setAiMode] = useState<AIMode | null>(null);
  const viewportHeight = useVisualViewportResize();


  useEffect(() => {
    setWelcomeHeading(welcomeHeadings[Math.floor(Math.random() * welcomeHeadings.length)]);
  }, []);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  const recognitionRef = useRef<any>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout>();

  const handleSubmit = useCallback(async (userInput: string) => {
    if (!userInput && !attachedFile) return;
    
    let finalAiMode = aiMode;
    if (isCodeMode) finalAiMode = 'code';
    if (isUncensoredMode) finalAiMode = 'uncensored';

    setInput("");
    setAttachedFile(null);
    await onMessageSubmit({ userInput, aiMode: finalAiMode, file: attachedFile });
    
    // Reset temporary modes, but not toggled modes
    if (aiMode === 'search' || aiMode === 'deep-research') {
        setAiMode(null);
    }
  }, [onMessageSubmit, attachedFile, aiMode, isCodeMode, isUncensoredMode]);

  const handleRegenerate = useCallback(() => {
    if (!activeChat || activeChat.messages.length === 0) return;

    const lastUserMessage = [...activeChat.messages].reverse().find(m => m.role === 'user');
    
    if (lastUserMessage) {
        onMessageSubmit({ userInput: lastUserMessage.contentForAI || lastUserMessage.content, aiMode: lastUserMessage.aiMode || null, file: lastUserMessage.file });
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
        setAiMode("deep-research");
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
    aiMode,
    setAiMode,
    isCodeMode,
    onCodeModeChange,
    isUncensoredMode,
    onUncensoredModeChange,
  };
  

  return (
    <div 
      className="flex flex-col flex-1 bg-background"
      style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}
    >
        <header className="p-2 flex items-center justify-between border-b flex-shrink-0">
             <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="md:hidden">
                <Menu />
            </Button>
            <div className="flex-1 text-center">
                <h1 className="font-semibold text-lg truncate px-2">{activeChat?.name || 'WinkyAI'}</h1>
            </div>
            <Button variant="ghost" size="icon" onClick={onNewChat} aria-label="New Chat">
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" className="fill-foreground"><path d="M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z"/></svg>
            </Button>
        </header>

        <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4">
          {!activeChat ? (
             <div className="flex flex-col items-center justify-center h-full text-center p-4">
                <div className="flex flex-col items-center justify-center gap-8">
                    <h1 className="text-2xl sm:text-4xl font-semibold text-gray-800 dark:text-gray-200">
                        {welcomeHeading}
                    </h1>
                    <div className="w-full max-w-3xl">
                        <ChatInput {...chatInputProps} />
                    </div>
                </div>
            </div>
          ) : (
            <div className="max-w-none">
            {activeChat.messages.map((message) => (
                <ChatMessage 
                    key={message.id} 
                    message={message} 
                    onSpeak={() => onSpeak(message.content)}
                    onRegenerate={handleRegenerate}
                />
            ))}
             {isGenerating && (
                <ChatMessage message={{id: 'thinking', role: 'assistant', content: ''}} onSpeak={() => {}} onRegenerate={() => {}}>
                    <div className="flex items-center justify-center gap-1.5 h-6">
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                        <div className="waveform-bar"></div>
                    </div>
                </ChatMessage>
            )}
            </div>
          )}
        </main>
        
         {activeChat && (
            <div className="px-4 pb-4 md:pb-6 flex-shrink-0 bg-gradient-to-t from-background via-background/80 to-transparent">
                <ChatInput {...chatInputProps} />
            </div>
         )}
      </div>
  );
}
