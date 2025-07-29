
"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { acquireKnowledgeFromVoiceInput } from "@/ai/flows/acquire-knowledge-from-voice-input";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { Send, Loader2, Sparkles, Mic, BrainCircuit, Bot, Search, Plus, MoreHorizontal } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import { MicButton } from "@/components/winkyx/mic-button";
import ReactMarkdown from 'react-markdown';
import { z } from "zod";
import { VoiceModeSelector, VoiceOption, VoiceOptions } from "@/components/winkyx/voice-mode-selector";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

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
  const [voiceMode, setVoiceMode] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>("Algenib");
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();
  const audioRef = useRef<HTMLAudioElement>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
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

  // Function to speak text using the new TTS flow
  const speak = async (text: string) => {
    if (!voiceMode || !text) return;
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
  
  // Auto-speak when assistant replies
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === 'assistant') {
      speak(lastMessage.content);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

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
        setTimeout(() => formRef.current?.requestSubmit(), 100);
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
        toast({
            title: "Browser Not Supported",
            description: "Your browser does not support the Web Speech API. Please try Chrome or Safari.",
        });
    }
  }, [toast]);
  
  const handleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement> | {deepResearch: boolean}) => {
    if ('preventDefault' in e) e.preventDefault();
    
    const userInput = input.trim();
    if (!userInput) return;

    setInput("");
    setIsGenerating(true);

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userInput,
    };
    const currentChatHistory = [...messages, userMessage];
    setMessages(currentChatHistory);

    try {
      let responseContent = "";
      const isDeepResearch = 'deepResearch' in e && e.deepResearch;
      
      if (isDeepResearch) {
        const { knowledge } = await acquireKnowledgeFromVoiceInput({
            voiceInput: userInput,
        });
        responseContent = knowledge;
      } else {
        const { smartResponse } = await generateSmartResponse({
            voiceTranscription: userInput,
            ultraMode: ultraMode,
            chatHistory: messages.slice(-10).map(m => ({role: m.role as 'user' | 'assistant', content: m.content})),
        });
        responseContent = smartResponse;
      }

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: responseContent,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Error generating response:", error);
      toast({
        variant: "destructive",
        title: "Uh oh! Something went wrong.",
        description:
          "There was a problem generating a response. Please try again.",
      });
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== userMessage.id)
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeepResearch = () => {
    if (!isGenerating && input.trim()) {
        handleSubmit({ deepResearch: true });
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && input.trim()) {
        formRef.current?.requestSubmit();
      }
    }
  };
  
  const suggestedPrompts = [
    "Create an image of a magazine cover of cute animals with headlines and text",
    "Create an image for a garden-themed birthday party invitation",
    "Create an image of an astronaut with an inflatable duck on Mars"
  ];

  if (voiceMode) {
    return (
        <div className="flex flex-col h-screen bg-background text-foreground font-body items-center justify-center p-4">
            <h1 className="text-4xl font-bold font-headline text-primary mb-8">Voice Mode</h1>
            <p className="text-muted-foreground mb-12">Listening for your command...</p>
            <MicButton 
                isListening={isListening} 
                onClick={handleListen} 
                disabled={isGenerating}
                className="w-32 h-32"
            />
            {isListening && (
                <div className="flex justify-center items-center gap-2 text-muted-foreground animate-pulse mt-8">
                    <Mic className="w-6 h-6" />
                    <span className="text-lg">Listening...</span>
                </div>
            )}
             <Button variant="ghost" onClick={() => setVoiceMode(false)} className="absolute bottom-8">Exit Voice Mode</Button>
        </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-background text-foreground font-body">
      <audio ref={audioRef} className="hidden" />
      <header className="flex items-center justify-between p-4 border-b shrink-0 bg-card">
        <h1 className="text-xl font-bold font-headline text-primary flex items-center gap-2">
          <Bot />
          WinkyX Ultra V4
        </h1>
        <div className="flex items-center space-x-4">
            <VoiceModeSelector 
                selectedVoice={selectedVoice}
                onVoiceChange={setSelectedVoice}
                voiceMode={voiceMode}
                onVoiceModeChange={setVoiceMode}
                disabled={isGenerating}
            />
           <Label htmlFor="ultra-mode" className="font-medium flex items-center gap-2 text-sm">
            <Sparkles className="text-accent-foreground/80 w-4 h-4" />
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
      
      <div className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto flex flex-col">
        <main
          ref={chatContainerRef}
          className="flex-1 p-6 flex flex-col justify-end"
        >
          {messages.length === 0 ? (
            <div className="text-center pb-8">
              <h1 className="text-5xl font-bold font-headline text-primary mb-4">WinkyX Ultra V4</h1>
              <p className="text-lg text-muted-foreground">Hey legend 👋 I’m WinkyX Ultra V4 — your search-slaying, voice-crackling, idea-bending AI sidekick. Talk to me, type to me, or hit Deep Research — I got your back!</p>
            </div>
          ) : (
            <div className="w-full">
              {messages.map((message) => (
                 <ChatMessage key={message.id} message={message}>
                    <ReactMarkdown
                        components={{
                            h1: ({node, ...props}) => <h1 className="text-2xl font-bold my-2" {...props} />,
                            h2: ({node, ...props}) => <h2 className="text-xl font-bold my-2" {...props} />,
                            ul: ({node, ...props}) => <ul className="list-disc pl-5 my-2" {...props} />,
                            ol: ({node, ...props}) => <ol className="list-decimal pl-5 my-2" {...props} />,
                            p: ({node, ...props}) => <p className="whitespace-pre-wrap leading-relaxed" {...props} />,
                            code: ({node, inline, className, children, ...props}) => {
                              const match = /language-(\w+)/.exec(className || '')
                              return !inline ? (
                                <pre className="bg-muted p-2 rounded-md my-2 overflow-x-auto"><code className={className} {...props}>{children}</code></pre>
                              ) : (
                                <code className="bg-muted px-1 rounded-md" {...props}>{children}</code>
                              )
                            }
                        }}
                    >
                        {message.content}
                    </ReactMarkdown>
                </ChatMessage>
              ))}
            </div>
          )}
          {isGenerating && (
             <div className="flex justify-center items-center gap-2 text-muted-foreground animate-pulse">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Jarvis is thinking...</span>
            </div>
          )}
          {isListening && (
            <div className="flex justify-center items-center gap-2 text-muted-foreground animate-pulse">
                <Mic className="w-4 h-4" />
                <span>Listening...</span>
            </div>
          )}
        </main>

        <div className="p-4 bg-transparent shrink-0">
            <div className="w-full">
               {messages.length === 0 && (
                <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {suggestedPrompts.map((prompt, i) => (
                        <button key={i} onClick={() => setInput(prompt)} className="w-full text-left p-3 bg-card rounded-lg hover:bg-muted transition-colors text-sm text-foreground">
                            {prompt}
                        </button>
                    ))}
                </div>
               )}
              <form
                ref={formRef}
                onSubmit={handleSubmit}
                className="relative flex flex-col gap-2"
              >
                  <>
                    <div className="relative flex items-center">
                      <Textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Create an image of a magazine cover of cute animals with headlines and text"
                        className="w-full min-h-[50px] resize-none rounded-lg border-2 pr-12 py-3 px-4 text-base bg-card border-muted focus-visible:ring-1 focus-visible:ring-ring"
                        disabled={isGenerating || isListening}
                        aria-label="Your message"
                      />
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex gap-2">
                          <Button
                            type="submit"
                            size="icon"
                            className="w-8 h-8 rounded-full"
                            disabled={isGenerating || !input.trim() || isListening}
                            aria-label="Send message"
                          >
                            {isGenerating ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                          </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {}} // Placeholder
                          disabled={isGenerating || isListening}
                          className="gap-2 bg-card border-muted hover:bg-muted"
                        >
                            <Plus className="h-4 w-4" />
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleSubmit({ deepResearch: false })}
                            disabled={isGenerating || !input.trim() || isListening}
                            aria-label="Search"
                            className="gap-2 bg-card border-muted hover:bg-muted"
                        >
                            <Search className="h-4 w-4" />
                            Search
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleDeepResearch}
                            disabled={isGenerating || !input.trim() || isListening}
                            aria-label="Deep Research"
                            className="gap-2 bg-card border-muted hover:bg-muted"
                        >
                            <BrainCircuit className="h-4 w-4" />
                            Deep Research
                        </Button>
                         <Button
                          type="button"
                          variant="outline"
                          onClick={() => {}} // Placeholder
                          disabled={isGenerating || isListening}
                          className="gap-2 bg-card border-muted hover:bg-muted"
                        >
                            <MoreHorizontal className="h-4 w-4" />
                        </Button>
                         <MicButton
                            isListening={isListening}
                            onClick={handleListen}
                            disabled={isGenerating}
                            className="ml-auto bg-card border-muted hover:bg-muted"
                        />
                    </div>
                  </>
              </form>
            </div>
        </div>
      </div>
    </div>
  );
}
