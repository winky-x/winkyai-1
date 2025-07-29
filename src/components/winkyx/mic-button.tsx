
"use client";

import { Button } from "@/components/ui/button";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

type MicButtonProps = {
  isListening: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
};

export function MicButton({ isListening, disabled, onClick, className }: MicButtonProps) {
  return (
    <Button
      type="button"
      size="icon"
      variant="outline"
      className={cn(
        "w-12 h-12 rounded-full transition-colors",
        isListening && "bg-destructive text-destructive-foreground hover:bg-destructive/90 animate-pulse",
        className
      )}
      onClick={onClick}
      disabled={disabled}
      aria-label={isListening ? "Stop listening" : "Start listening"}
    >
      {isListening ? (
        <MicOff className="h-6 w-6" />
      ) : (
        <Mic className="h-6 w-6" />
      )}
    </Button>
  );
}
