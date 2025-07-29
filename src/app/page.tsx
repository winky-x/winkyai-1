"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { acquireKnowledgeFromVoiceInput } from "@/ai/flows/acquire-knowledge-from-voice-input";
import { Send, Loader2, Sparkles, Mic } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";
import { MicButton } from "@/components/winkyx/mic-button";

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
  const [roastMode, setRoastMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();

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
            "Hey there! I'm WinkyX, your personal voice alchemist. What's on your mind? I'm listening...",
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

  // Function to speak text using browser's TTS
  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      utterance.voice = voices.find(v => v.name.includes('Google') && v.lang.startsWith('en')) || voices[0] || null;
      utterance.pitch = 1;
      utterance.rate = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };
  
  // Auto-speak when assistant replies
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === 'assistant') {
      speak(lastMessage.content);
    }
  }, [messages]);

  // Setup SpeechRecognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window) {
      const recognition = new window.webkitSpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        // Automatically submit the form after transcription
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
    }
  }, [toast]);
  
  const handleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const userInput = input.trim();
    if (!userInput) return;

    setInput("");
    setIsGenerating(true);

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userInput,
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      // Use the RAG flow if the user's query sounds like a question needing real-time info.
      const isQuestion = userInput.toLowerCase().match(/^(who|what|when|where|why|how|which|tell me about)/) || userInput.endsWith('?');
      let responseContent = "";

      if(isQuestion) {
        const { knowledge } = await acquireKnowledgeFromVoiceInput({
            voiceInput: userInput,
        });
        responseContent = knowledge;
      } else {
        const { smartResponse } = await generateSmartResponse({
            voiceTranscription: userInput,
            humorMode: roastMode,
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
      // Rollback the user message on failure
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== userMessage.id)
      );
    } finally {
      setIsGenerating(false);
    }
  };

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
      <header className="flex items-center justify-between p-4 border-b shadow-sm shrink-0">
        <h1 className="text-2xl font-bold font-headline text-primary">
          Jarvis Ultra v4
        </h1>
        <div className="flex items-center space-x-3">
          <Label htmlFor="roast-mode" className="font-medium flex items-center gap-2">
            <Sparkles className="text-accent-foreground/80 w-4 h-4" />
            Roast Mode
          </Label>
          <Switch
            id="roast-mode"
            checked={roastMode}
            onCheckedChange={setRoastMode}
            disabled={isGenerating}
            aria-label="Toggle roast mode"
          />
        </div>
      </header>

      <main
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto p-6 space-y-8"
      >
        <div className="max-w-4xl mx-auto w-full">
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}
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
            className="relative flex items-center gap-2"
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What's on your mind? I'm listening..."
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
          </form>
        </div>
      </footer>
    </div>
  );
}
