import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { User } from "lucide-react";

export function UserAvatar() {
  return (
    <Avatar className="w-10 h-10 border">
      <AvatarFallback className="bg-secondary text-secondary-foreground">
        <User className="h-5 w-5" />
      </AvatarFallback>
    </Avatar>
  );
}
