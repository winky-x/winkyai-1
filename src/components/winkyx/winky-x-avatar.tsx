import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bot } from "lucide-react";

export function WinkyXAvatar() {
  return (
    <Avatar className="w-10 h-10">
      <AvatarFallback className="bg-primary text-primary-foreground">
        <Bot className="h-5 w-5" />
      </AvatarFallback>
    </Avatar>
  );
}
