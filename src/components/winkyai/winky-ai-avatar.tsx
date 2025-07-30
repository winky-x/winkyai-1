import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import Image from "next/image";

export function WinkyAIAvatar({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
    const sizeClasses = size === 'lg' ? 'w-12 h-12' : 'w-8 h-8';
  return (
    <Avatar className={cn("bg-primary", sizeClasses)}>
      <AvatarFallback className="bg-transparent text-primary-foreground">
        <Image src="/wink.png" alt="WinkyAI" width={size === 'lg' ? 32 : 20} height={size === 'lg' ? 32 : 20} />
      </AvatarFallback>
    </Avatar>
  );
}
