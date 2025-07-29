import { cn } from "@/lib/utils";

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
        "flex items-start gap-4 my-6",
        role === "user" ? "justify-end" : "justify-start"
      )}
    >
      <div
        className={cn(
          "p-4 max-w-[90%] rounded-2xl",
          "prose prose-sm dark:prose-invert",
          role === "user"
            ? "bg-secondary text-secondary-foreground"
            : "bg-transparent text-foreground"
        )}
      >
        {children}
      </div>
    </div>
  );
}
