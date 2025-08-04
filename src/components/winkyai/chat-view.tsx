
"use client";

import { useState, useRef, useEffect, type FormEvent, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowUp, Camera, File, Menu, Mic, Paperclip, Search, Telescope, Wrench, Code2, ShieldOff, X } from "lucide-react";
import { ChatMessage } from "@/components/winkyai/chat-message";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ChatSession, AIMode, HandleMessageSubmitParams } from "@/lib/types";
import Image from "next/image";
import { FilePreview } from "./file-preview";
import useVisualViewportResize from "@/hooks/use-visual-viewport-resize";
import { TooltipWrapper } from "./tooltip-wrapper";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { ThemeLogo } from "./theme-logo";

declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

const welcomeHeadings = [
    "How can I help you today?", "What can I help you create?", "Ask me anything...", "Let's build something amazing."
];

const ChatEmptyState = ({ heading }: { heading: string }) => (
    <div className="flex flex-col items-center justify-center h-full text-center p-4">
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center justify-center gap-8"
        >
            <h1 className="text-2xl sm:text-4xl font-semibold text-gray-800 dark:text-gray-200">
                {heading}
            </h1>
        </motion.div>
    </div>
);

const AIModeBadge = ({ aiMode, onClear }: { aiMode: AIMode, onClear: () => void }) => {
    if (!aiMode) return null;
    return (
        <Badge
            variant="outline"
            className="capitalize flex items-center gap-2 border-0 bg-black text-white dark:text-cyan-300 py-2 px-4"
        >
            <div className="flex items-center gap-2">
                {aiMode === 'deep-research' && <Telescope className="w-4 h-4" />}
                {aiMode === 'search' && <Search className="w-4 h-4" />}
                {aiMode.replace('-', ' ')}
            </div>
            <button type="button" className="w-4 h-4" onClick={onClear} aria-label="Clear Mode">
                <X className="w-4 h-4"/>
            </button>
        </Badge>
    );
};


const InputActions = ({ setAiMode, speakMode, onSpeakModeChange, hasContent, isGenerating, handleListen, isListening, handleFileUpload, handleTakePhoto, isCodeMode, onCodeModeChange, isUncensoredMode, onUncensoredModeChange, aiMode }: any) => (
    <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-1">
             <TooltipWrapper text="Attach File">
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="ghost" className="w-9 h-9 rounded-full flex-shrink-0" aria-label="Attach file">
                             <Paperclip className="w-5 h-5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="mb-2">
                        <DropdownMenuItem onClick={handleTakePhoto}><Camera className="mr-2 h-4 w-4"/> Take Photo</DropdownMenuItem>
                        <DropdownMenuItem onClick={handleFileUpload}><File className="mr-2 h-4 w-4"/> Upload File</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
             </TooltipWrapper>

            <TooltipWrapper text="Tools & Modes">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                         <Button type="button" variant="ghost" className="text-sm font-normal gap-2 px-3" aria-label="Open tools and modes">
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

             <div className="hidden md:flex items-center gap-2">
                 {aiMode && (aiMode === 'deep-research' || aiMode === 'search') && (
                    <>
                        <div className="h-6 w-px bg-border mx-2" />
                        <AIModeBadge aiMode={aiMode} onClear={() => setAiMode(null)} />
                    </>
                 )}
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
                        className="w-9 h-9 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 flex-shrink-0"
                        disabled={isGenerating}
                        aria-label="Send message"
                    >
                        <ArrowUp className="h-4 w-4" />
                    </Button>
                </TooltipWrapper>
            ) : (
                <TooltipWrapper text="Start Voice Input">
                    <Button
                        type="button"
                        size="icon"
                        className={`w-9 h-9 rounded-full flex-shrink-0 bg-background text-foreground border hover:bg-background ${isListening ? 'listening-pulse' : ''}`}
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

const ChatInput = ({ isGenerating, handleFormSubmit, input, setInput, attachedFile, setAttachedFile, handleKeyDown, handleListen, isListening, speakMode, onSpeakModeChange, aiMode, setAiMode, isCodeMode, onCodeModeChange, isUncensoredMode, onUncensoredModeChange }: any) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const photoInputRef = useRef<HTMLInputElement>(null);
    const hasContent = input.trim().length > 0 || attachedFile;
    const viewportHeight = useVisualViewportResize();
    
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
            let maxHeight;

            if (isMobile) {
                const availableHeight = viewportHeight || window.innerHeight;
                maxHeight = availableHeight * 0.4; // 40% of the visible height
            } else {
                maxHeight = window.innerHeight * 0.35; // 35% of the window height
            }
            
            textarea.style.height = 'auto'; // Reset height
            const newHeight = Math.min(textarea.scrollHeight, maxHeight);
            textarea.style.height = `${newHeight}px`;
        }
    }, [input, viewportHeight]);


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
        if(e.target) e.target.value = '';
    }

    const handleTakePhoto = () => photoInputRef.current?.click();
    const handleFileUpload = () => fileInputRef.current?.click();
    
    const isTempModeActive = aiMode === 'deep-research' || aiMode === 'search';
    
    return (
        <div className="relative w-full max-w-3xl mx-auto">
           <form
           onSubmit={handleFormSubmit}
           className="premium-border-form flex flex-col gap-2 p-3 shadow-lg"
           >
                {isTempModeActive && (
                     <div className="mb-2 inline-flex md:hidden">
                        <AIModeBadge aiMode={aiMode} onClear={() => setAiMode(null)} />
                     </div>
                )}
                {attachedFile && (
                    <div className="relative mb-2 p-2 bg-muted/50 rounded-lg max-w-fit">
                        <FilePreview file={attachedFile} />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-background hover:bg-muted"
                            onClick={() => setAttachedFile(null)}
                            aria-label="Remove attached file"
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
                   className="w-full flex-1 resize-none bg-transparent focus:outline-none text-base pl-2 transition-[height] duration-200"
                   rows={1}
                   disabled={isGenerating}
                   aria-label="Message WinkyAI..."
               />
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*,application/pdf" />
                <input type="file" accept="image/*" capture="environment" ref={photoInputRef} onChange={handleFileChange} className="hidden" />
               <InputActions 
                setAiMode={setAiMode}
                speakMode={speakMode}
                onSpeakModeChange={onSpeakModeChange}
                hasContent={hasContent}
                isGenerating={isGenerating}
                handleListen={handleListen}
                isListening={isListening}
                handleFileUpload={handleFileUpload}
                handleTakePhoto={handleTakePhoto}
                isCodeMode={isCodeMode}
                onCodeModeChange={onCodeModeChange}
                isUncensoredMode={isUncensoredMode}
                onUncensoredModeChange={onUncensoredModeChange}
                aiMode={aiMode}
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
    onMessageSubmit: (params: HandleMessageSubmitParams) => Promise<void>;
    onSpeak: (text: string) => Promise<void>;
    onNewChat: () => void;
    onToggleSidebar: () => void;
}

const YuvrajDialog = () => (
    <DialogContent className="max-w-md">
        <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
                <ThemeLogo />
                About the Creator
            </DialogTitle>
             <DialogDescription asChild>
                <div className="text-sm text-muted-foreground pt-4 text-left">
                    <p className="font-semibold text-foreground">Yuvraj Chandra</p>
                    <p className="text-sm text-muted-foreground">Class 8th H, Police DAV School</p>
                    <p className="mt-4">
                        This AI chat application, WinkyAI, was built by me, a 13-year-old developer with a passion for coding and artificial intelligence.
                    </p>
                    <p className="mt-2">
                        Building this app took countless hours of learning, debugging, and experimenting with technologies like Next.js, Tailwind CSS, and Google's Generative AI. I wanted to create something that was not only functional but also fast, beautiful, and intelligent.
                    </p>
                    <p className="mt-2">
                        Thanks for checking out my project!
                    </p>
                </div>
            </DialogDescription>
        </DialogHeader>
    </DialogContent>
);

export function ChatView({ 
    activeChat, 
    isGenerating, 
    speakMode, 
    onSpeakModeChange, 
    onMessageSubmit, 
    onSpeak, 
    onNewChat, 
    onToggleSidebar, 
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();
  const [welcomeHeading, setWelcomeHeading] = useState(welcomeHeadings[0]);
  const [attachedFile, setAttachedFile] = useState<{data: string, type: string, name: string} | null>(null);
  const [aiMode, setAiMode] = useState<AIMode | null>(null);
  const [isCodeMode, setIsCodeMode] = useState(false);
  const [isUncensoredMode, setIsUncensoredMode] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);
  const viewportHeight = useVisualViewportResize();


  useEffect(() => {
    setHasMounted(true);
    setWelcomeHeading(welcomeHeadings[Math.floor(Math.random() * welcomeHeadings.length)]);
  }, []);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const handleSubmit = useCallback(async (currentInput: string) => {
    if (!currentInput.trim() && !attachedFile) return;
    
    setInput("");
    setAttachedFile(null);
    await onMessageSubmit({ 
        userInput: currentInput, 
        aiMode, 
        file: attachedFile,
        isCodeMode,
        isUncensoredMode
    });
    
    if (aiMode === 'search' || aiMode === 'deep-research') {
        setAiMode(null);
    }
  }, [onMessageSubmit, attachedFile, aiMode, isCodeMode, isUncensoredMode]);

  const handleRegenerate = useCallback(() => {
    if (!activeChat || activeChat.messages.length === 0) return;

    const lastUserMessage = [...activeChat.messages].reverse().find(m => m.role === 'user');
    
    if (lastUserMessage) {
        onMessageSubmit({ 
            userInput: lastUserMessage.content || "", 
            contentForAI: lastUserMessage.contentForAI,
            aiMode: lastUserMessage.aiMode || null, 
            file: lastUserMessage.file,
            isCodeMode: lastUserMessage.aiMode === 'code',
            isUncensoredMode: lastUserMessage.aiMode === 'uncensored'
        });
    } else {
        toast({
            variant: "destructive",
            title: "Cannot regenerate",
            description: "No previous user message found.",
        });
    }
  }, [activeChat, onMessageSubmit, toast]);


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
        setInput(transcript); // Set input instead of directly submitting
        handleSubmit(transcript);
      };
      recognition.onerror = (event: any) => {
        toast({
            variant: "destructive",
            title: "Speech Recognition Error",
            description: `Error: ${event.error}. Please ensure mic permissions are enabled.`,
        });
        setIsListening(false);
      };
      recognitionRef.current = recognition;
    }
  }, [toast, handleSubmit]);

  const handleListen = () => {
    if (!recognitionRef.current) {
        toast({
            title: "Browser Not Supported",
            description: "Speech recognition is not supported in this browser.",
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

  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeChat?.messages]);

  const chatInputProps = {
    isGenerating, handleFormSubmit, input, setInput, attachedFile, setAttachedFile, handleKeyDown,
    handleListen, isListening, speakMode, onSpeakModeChange, aiMode, setAiMode, isCodeMode,
    onCodeModeChange: setIsCodeMode, isUncensoredMode, onUncensoredModeChange: setIsUncensoredMode,
  };

  return (
    <Dialog>
    <div 
      className="flex flex-col flex-1 bg-background"
      style={{ height: viewportHeight ? `${viewportHeight}px` : '100dvh' }}
    >
        <motion.header
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="p-2 flex items-center justify-between border-b flex-shrink-0 relative h-[65px]"
        >
             <div className="md:hidden">
                <Button variant="ghost" size="icon" onClick={onToggleSidebar} aria-label="Toggle sidebar">
                    <Menu />
                </Button>
            </div>
             <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center">
                <h1 className="font-semibold text-lg">WinkyAI</h1>
                 {hasMounted && (!activeChat || activeChat.messages.length === 0) && (
                    <DialogTrigger asChild>
                        <span className="text-sm text-muted-foreground cursor-pointer hover:text-foreground transition-colors ml-2 whitespace-nowrap">
                            by Yuvraj Chandra
                        </span>
                    </DialogTrigger>
                 )}
            </div>
            <div className="ml-auto">
                <Button variant="ghost" size="icon" onClick={onNewChat} aria-label="New Chat">
                    <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" className="fill-foreground"><path d="M440-440H200v-80h240v-240h80v240h240v80H520v240h-80v-240Z"/></svg>
                </Button>
            </div>
        </motion.header>

        <main ref={chatContainerRef} className="flex-1 overflow-y-auto p-4">
          {!activeChat || activeChat.messages.length === 0 ? (
            <ChatEmptyState heading={welcomeHeading} />
          ) : (
            <div className="max-w-none">
            <AnimatePresence initial={false}>
                {activeChat.messages.map((message) => (
                    <ChatMessage 
                        key={message.id} 
                        message={message} 
                        onSpeak={() => onSpeak(message.content || "")}
                        onRegenerate={handleRegenerate}
                    />
                ))}
            </AnimatePresence>
            </div>
          )}
        </main>
        
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="px-4 pb-4 md:pb-6 flex-shrink-0 bg-gradient-to-t from-background via-background/80 to-transparent"
            >
                <ChatInput {...chatInputProps} />
            </motion.div>
        </AnimatePresence>
      </div>
      <YuvrajDialog />
      </Dialog>
  );
}
