import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Image from "next/image";

export function WinkyXAvatar() {
  return (
    <Avatar className="w-8 h-8">
      <AvatarFallback className="bg-primary text-primary-foreground">
        <Image src="/wink.png" alt="WinkyX" width={24} height={24} />
      </AvatarFallback>
    </Avatar>
  );
}
