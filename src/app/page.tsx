"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { generateSmartResponse } from "@/ai/flows/generate-smart-response";
import { Send, Loader2, Sparkles } from "lucide-react";
import { ChatMessage } from "@/components/winkyx/chat-message";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "init",
      role: "assistant",
      content:
        "Hey there! I'm WinkyX, your personal voice alchemist. What's on your mind? I'm listening...",
    },
  ]);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [roastMode, setRoastMode] = useState(false);
  const { toast } = useToast();

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    chatContainerRef.current?.scrollTo({
      top: chatContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);
  
  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      // You can add logic here to select a preferred voice
      utterance.voice = voices[0] || null;
      utterance.pitch = 1;
      utterance.rate = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };

  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === 'assistant') {
      speak(lastMessage.content);
    }
  }, [messages]);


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
      const { smartResponse } = await generateSmartResponse({
        voiceTranscription: userInput,
        humorMode: roastMode,
      });

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: smartResponse,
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
          WinkyX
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
        </div>
      </main>

      <footer className="p-4 border-t bg-background shrink-0">
        <div className="max-w-4xl mx-auto">
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="relative"
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What's on your mind? I'm listening..."
              className="w-full min-h-[60px] resize-none rounded-lg border-2 pr-20 py-3 px-4 text-base"
              disabled={isGenerating}
              aria-label="Your message"
            />
            <Button
              type="submit"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full"
              disabled={isGenerating || !input.trim()}
              aria-label="Send message"
            >
              {isGenerating ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Send className="h-6 w-6" />
              )}
            </Button>
          </form>
        </div>
      </footer>
    </div>
  );
}
