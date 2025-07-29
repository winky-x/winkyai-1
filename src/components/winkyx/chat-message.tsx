import { cn } from "@/lib/utils";
import { UserAvatar } from "./user-avatar";
import { WinkyXAvatar } from "./winky-x-avatar";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export function ChatMessage({ message }: { message: Message }) {
  const { role, content } = message;

  return (
    <div
      className={cn(
        "flex items-start gap-4 my-6",
        role === "user" && "justify-end"
      )}
    >
      {role === "assistant" && <WinkyXAvatar />}
      <div
        className={cn(
          "rounded-xl p-4 max-w-[80%]",
          role === "user"
            ? "bg-primary text-primary-foreground"
            : "bg-card border"
        )}
      >
        <p className="whitespace-pre-wrap leading-relaxed">{content}</p>
      </div>
      {role === "user" && <UserAvatar />}
    </div>
  );
}
