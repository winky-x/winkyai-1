import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { User } from "lucide-react";

export function UserAvatar() {
  return (
    <Avatar className="w-8 h-8">
      <AvatarFallback className="bg-secondary text-secondary-foreground">
        <User className="h-4 w-4" />
      </AvatarFallback>
    </Avatar>
  );
}
