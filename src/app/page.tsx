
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
import { Send, Loader2, Sparkles, Mic, BrainCircuit, Bot } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import { MicButton } from "@/components/winkyx/mic-button";
import ReactMarkdown from 'react-markdown';
import { VoiceModeSelector, VoiceOptions, type VoiceOption } from "@/components/winkyx/voice-mode-selector";
import { z } from "zod";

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
    } else {
      setMessages([
        {
          id: "init",
          role: "assistant",
          content:
            "Hey legend 👋 I’m Jarvis Ultra v4 — your search-slaying, voice-crackling, idea-bending AI sidekick. Talk to me, type to me, or hit Deep Research — I got your back!",
        },
      ]);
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
        // "Deep Research" button was clicked, use the knowledge acquisition flow
        const { knowledge } = await acquireKnowledgeFromVoiceInput({
            voiceInput: userInput,
        });
        responseContent = knowledge;
      } else {
        // Standard "Send" button was clicked, use the smart response flow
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
      // remove the user message if the assistant failed to respond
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

  return (
    <div className="flex flex-col h-screen bg-background text-foreground font-body">
      <audio ref={audioRef} className="hidden" />
      <header className="flex items-center justify-between p-4 border-b shadow-sm shrink-0">
        <h1 className="text-2xl font-bold font-headline text-primary flex items-center gap-2">
          <Bot />
          Jarvis Ultra v4
        </h1>
        <div className="flex items-center space-x-4">
           <VoiceModeSelector 
              selectedVoice={selectedVoice}
              onVoiceChange={setSelectedVoice}
              voiceMode={voiceMode}
              onVoiceModeChange={setVoiceMode}
              disabled={isGenerating}
            />
           <Label htmlFor="ultra-mode" className="font-medium flex items-center gap-2">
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

      <main
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto p-6 space-y-8"
      >
        <div className="max-w-4xl mx-auto w-full">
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
        </div>
      </main>

      <footer className="p-4 border-t bg-background shrink-0">
        <div className="max-w-4xl mx-auto">
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="relative flex flex-col gap-2"
          >
             { voiceMode ? (
                 <div className="flex justify-center items-center p-8">
                    <MicButton
                      isListening={isListening}
                      onClick={handleListen}
                      disabled={isGenerating}
                      className="w-24 h-24"
                    />
                 </div>
             ) : (
                <>
                  <div className="relative flex items-center">
                    <Textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Talk to me, type to me, or hit Deep Research..."
                      className="w-full min-h-[60px] resize-none rounded-lg border-2 pr-28 py-3 px-4 text-base"
                      disabled={isGenerating || isListening}
                      aria-label="Your message"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex gap-2">
                        <MicButton
                            isListening={isListening}
                            onClick={handleListen}
                            disabled={isGenerating}
                        />
                        <Button
                          type="submit"
                          size="icon"
                          className="w-12 h-12 rounded-full"
                          disabled={isGenerating || !input.trim() || isListening}
                          aria-label="Send message"
                        >
                          {isGenerating ? (
                            <Loader2 className="h-6 w-6 animate-spin" />
                          ) : (
                            <Send className="h-6 w-6" />
                          )}
                        </Button>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                      <Button
                          type="button"
                          variant="outline"
                          onClick={handleDeepResearch}
                          disabled={isGenerating || !input.trim() || isListening}
                          aria-label="Deep Research"
                          className="gap-2"
                      >
                          <BrainCircuit className="h-4 w-4" />
                          Deep Research
                      </Button>
                  </div>
                </>
             )
            }
          </form>
        </div>
      </footer>
    </div>
  );
}
