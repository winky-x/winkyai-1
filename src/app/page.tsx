
"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { acquireKnowledgeFromVoiceInput } from "@/ai/flows/acquire-knowledge-from-voice-input";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { Send, Loader2, Sparkles, Mic, Bot, Speaker } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import ReactMarkdown from 'react-markdown';
import { z } from "zod";
import { VoiceOption } from "@/components/winkyx/voice-mode-selector";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

// Moved from text-to-speech.ts to avoid "use server" export error
export const VoiceOptions = z.enum(['Algenib', 'Achernar']);

// SpeechRecognition type definition for browser compatibility
declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [ultraMode, setUltraMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isVoiceChatMode, setIsVoiceChatMode] = useState(false);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>('Algenib');


  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);

  // Load chat history from localStorage on initial render
  useEffect(() => {
    const savedMessages = localStorage.getItem("chatHistory");
    if (savedMessages) {
      setMessages(JSON.parse(savedMessages));
    }
  }, []);

  // Save chat history to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem("chatHistory", JSON.stringify(messages));
  }, [messages]);

  // Scroll to the bottom of the chat on new messages
  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = `${scrollHeight}px`;
    }
  }, [input]);

  // Function to speak text using the TTS flow
  const speak = async (text: string, voice: VoiceOption = 'Algenib') => {
    if (!text) return;
    try {
      const { audioDataUri } = await textToSpeech({ textToSpeak: text, voice: voice });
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
        // Automatically submit if in voice chat mode
        if(isVoiceChatMode) {
            handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>, transcript);
        }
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
  }, [isVoiceChatMode, toast]);
  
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
      setIsVoiceChatMode(true);
      recognitionRef.current?.start();
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>, customInput?: string) => {
    e.preventDefault();
    const userInput = customInput || input.trim();
    if (!userInput) return;

    setInput("");
    setIsGenerating(true);
    if(isVoiceChatMode && !customInput) setIsVoiceChatMode(false);


    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userInput,
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const { smartResponse } = await generateSmartResponse({
          voiceTranscription: userInput,
          ultraMode: ultraMode,
          chatHistory: messages.slice(-10).map(m => ({role: m.role as 'user' | 'assistant', content: m.content})),
      });
      const responseContent = smartResponse;
      
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: responseContent,
      };
      
      // Run TTS and UI update in parallel
      await Promise.all([
        speak(responseContent, selectedVoice),
        (async () => setMessages((prev) => [...prev, assistantMessage]))()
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
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== userMessage.id)
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeepResearch = async () => {
    const userInput = input.trim();
    if (!userInput || isGenerating) return;

    setInput("");
    setIsGenerating(true);

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: `Deep research: ${userInput}`,
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const { knowledge } = await acquireKnowledgeFromVoiceInput({
          voiceInput: userInput,
      });
      const responseContent = knowledge;
      
      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: responseContent,
      };

      // Run TTS and UI update in parallel
      await Promise.all([
        speak(responseContent, selectedVoice),
        (async () => setMessages((prev) => [...prev, assistantMessage]))()
      ]);

    } catch (error) {
      console.error("Error generating deep research response:", error);
      toast({
        variant: "destructive",
        title: "Deep Research Failed",
        description:
          "There was a problem generating the research response. Please try again.",
      });
       // Rollback the user message on failure
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== userMessage.id)
      );
    } finally {
      setIsGenerating(false);
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && input.trim()) {
        handleSubmit(e as any);
      }
    }
  };
  
  const suggestedPrompts = [
    "What's the best free AI IDE for React Native?",
    "Write a short, funny poem about a programmer who loves coffee.",
    "Explain the concept of 'serverless' in simple terms."
  ];

  if (isVoiceChatMode) {
    return (
        <div className="flex flex-col h-screen bg-background text-foreground font-body items-center justify-center p-4 relative">
            <Button variant="ghost" onClick={() => {
                setIsVoiceChatMode(false);
                if (isListening) recognitionRef.current?.stop();
            }} className="absolute top-8 right-8 text-muted-foreground hover:text-foreground">Exit Voice Mode</Button>
            
            <h1 className="text-4xl font-bold font-headline text-primary mb-8">
              {isListening ? "Listening..." : "Voice Mode"}
            </h1>
            
            <button
                onClick={handleListen}
                disabled={isGenerating}
                className={`w-32 h-32 rounded-full flex items-center justify-center bg-primary text-primary-foreground transition-all duration-300 ${isListening ? 'listening-pulse' : ''}`}
                aria-label={isListening ? "Stop listening" : "Start listening"}
            >
                <Mic className="w-16 h-16" />
            </button>
            <p className="text-muted-foreground mt-8 h-12 text-center text-lg px-4">{input || 'Say something...'}</p>

            {input && !isGenerating && (
                <div className="flex gap-4 mt-4">
                    <Button onClick={() => handleSubmit({ preventDefault: () => {} } as FormEvent<HTMLFormElement>)}>Send</Button>
                    <Button variant="outline" onClick={() => setInput("")}>Retry</Button>
                </div>
            )}
        </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground font-body">
      <audio ref={audioRef} className="hidden" />
      <header className="flex items-center justify-between p-4 border-b shrink-0 bg-card/80 backdrop-blur-sm">
        <h1 className="text-xl font-bold font-headline text-primary flex items-center gap-2">
          <Bot />
          Jarvis Ultra v4
        </h1>
        <div className="flex items-center space-x-4">
           <Label htmlFor="ultra-mode" className="font-medium flex items-center gap-2 text-sm">
            <Sparkles className="text-primary/80 w-4 h-4" />
            Ultra Mode
          </Label>
          <Switch
            id="ultra-mode"
            checked={ultraMode}
            onCheckedChange={setUltraMode}
            disabled={isGenerating}
            aria-label="Toggle ultra intelligent mode"
          />
        </div>
      </header>
      
      <div className="flex-1 w-full max-w-4xl mx-auto flex flex-col relative">
        <main
          ref={chatContainerRef}
          className="flex-1 p-6 pb-32 overflow-y-auto" // Added padding-bottom
        >
          {messages.length === 0 ? (
            <div className="text-center pt-8 pb-16">
              <h1 className="text-5xl font-bold font-headline text-primary mb-4">Jarvis Ultra v4</h1>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">Hey legend 👋 I’m Jarvis — your search-slaying, voice-crackling, idea-bending AI sidekick. Talk to me, type to me, or hit Deep Research — I got your back!</p>
            </div>
          ) : (
            <div className="w-full">
              {messages.map((message) => (
                 <ChatMessage key={message.id} message={message}>
                    <div className="relative">
                      {message.role === 'assistant' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="absolute -top-2 -right-2 w-7 h-7 text-muted-foreground hover:text-foreground"
                          onClick={() => speak(message.content, selectedVoice)}
                        >
                          <Speaker className="w-4 h-4" />
                        </Button>
                      )}
                      <ReactMarkdown
                          components={{
                              h1: ({node, ...props}) => <h1 className="text-2xl font-bold my-4" {...props} />,
                              h2: ({node, ...props}) => <h2 className="text-xl font-bold my-3" {...props} />,
                              h3: ({node, ...props}) => <h3 className="text-lg font-bold my-2" {...props} />,
                              ul: ({node, ...props}) => <ul className="list-disc pl-6 my-2 space-y-1" {...props} />,
                              ol: ({node, ...props}) => <ol className="list-decimal pl-6 my-2 space-y-1" {...props} />,
                              p: ({node, ...props}) => <p className="whitespace-pre-wrap leading-relaxed my-2" {...props} />,
                              blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-primary/50 pl-4 italic text-muted-foreground my-4" {...props} />,
                              code: ({node, inline, className, children, ...props}) => {
                                const match = /language-(\w+)/.exec(className || '')
                                return !inline ? (
                                  <div className="my-4 rounded-md bg-card/50 border">
                                    <div className="flex items-center justify-between px-3 py-1 bg-muted/50 rounded-t-md">
                                        <span className="text-xs text-muted-foreground">{match ? match[1] : ''}</span>
                                    </div>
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
          {isGenerating && (
             <div className="flex items-center gap-3 animate-pulse px-6">
                <div className="w-10 h-10 rounded-full bg-card border flex-shrink-0"></div>
                <div className="flex-1 space-y-2">
                    <div className="h-4 bg-card rounded w-3/4"></div>
                    <div className="h-4 bg-card rounded w-1/2"></div>
                </div>
            </div>
          )}
        </main>

        <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-background via-background to-transparent">
            <div className="w-full max-w-3xl mx-auto px-4 pb-4">
               {messages.length === 0 && (
                <div className="mb-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {suggestedPrompts.map((prompt, i) => (
                        <button key={i} onClick={() => setInput(prompt)} className="w-full text-left p-3 bg-card border rounded-lg hover:bg-muted transition-colors text-sm text-foreground">
                            {prompt}
                        </button>
                    ))}
                </div>
               )}
              <div className="relative">
                <form
                  onSubmit={handleSubmit}
                  className="flex items-end gap-2 p-3 rounded-2xl border bg-card shadow-lg"
                >
                    <textarea
                      ref={textareaRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Message Jarvis..."
                      className="w-full max-h-48 resize-none bg-transparent focus:outline-none text-base p-2"
                      rows={1}
                      disabled={isGenerating}
                      aria-label="Your message"
                    />
                    <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleDeepResearch}
                          disabled={isGenerating || !input.trim()}
                          aria-label="Deep research"
                        >
                          Deep Research
                        </Button>
                        {input.trim() ? (
                          <Button
                            type="submit"
                            size="icon"
                            className="w-9 h-9 rounded-full bg-primary hover:bg-primary/90"
                            disabled={isGenerating || !input.trim()}
                            aria-label="Send message"
                          >
                            <Send className="h-5 w-5" />
                          </Button>
                        ) : (
                          <Button
                              type="button"
                              size="icon"
                              className="w-9 h-9 rounded-full bg-primary hover:bg-primary/90"
                              onClick={handleListen}
                              disabled={isGenerating}
                              aria-label="Use microphone"
                          >
                              <Mic className="h-5 w-5" />
                          </Button>
                        )}
                    </div>
                </form>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground py-2">Jarvis can make mistakes. Consider checking important information.</p>
        </div>
      </div>
    </div>
  );
}

    