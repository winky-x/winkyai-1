import { cn } from "@/lib/utils";
import { WinkyXAvatar } from "./winky-x-avatar";
import { UserAvatar } from "./user-avatar";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export function ChatMessage({ message, children }: { message: Message, children: React.ReactNode }) {
  const { role } = message;

  return (
    <div
      className={cn(
        "flex items-start gap-4 my-4",
        role === "user" ? "justify-end" : "justify-start"
      )}
    >
        {role === 'assistant' && <WinkyXAvatar />}
        <div
            className={cn(
            "px-4 py-2 max-w-[90%] sm:max-w-[75%] rounded-2xl",
            "prose prose-sm dark:prose-invert",
            role === "user"
                ? "bg-primary text-primary-foreground"
                : "bg-muted"
            )}
        >
            {children}
        </div>
      {role === 'user' && <UserAvatar />}
    </div>
  );
}
