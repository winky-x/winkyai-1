
"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Mic } from "lucide-react";
import { z } from "zod";

export const VoiceOptions = z.enum(['Algenib', 'Achernar']);
export type VoiceOption = z.infer<typeof VoiceOptions>;


type VoiceModeSelectorProps = {
    selectedVoice: VoiceOption;
    onVoiceChange: (voice: VoiceOption) => void;
    voiceMode: boolean;
    onVoiceModeChange: (enabled: boolean) => void;
    disabled?: boolean;
}

export function VoiceModeSelector({ selectedVoice, onVoiceChange, voiceMode, onVoiceModeChange, disabled }: VoiceModeSelectorProps) {
  return (
    <div className="flex items-center space-x-4">
      <Select
        value={selectedVoice}
        onValueChange={(value) => onVoiceChange(value as VoiceOption)}
        disabled={disabled || !voiceMode}
      >
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="Select Voice" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="Algenib">Jarvis (Male)</SelectItem>
          <SelectItem value="Achernar">Eva (Female)</SelectItem>
        </SelectContent>
      </Select>
      <Label htmlFor="voice-mode" className="font-medium flex items-center gap-2">
        <Mic className="text-accent-foreground/80 w-4 h-4" />
        Voice Mode
      </Label>
      <Switch
        id="voice-mode"
        checked={voiceMode}
        onCheckedChange={onVoiceModeChange}
        disabled={disabled}
        aria-label="Toggle voice mode"
      />
    </div>
  );
}
