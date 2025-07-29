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
        "flex items-start gap-4 my-4",
        role === "user" && "justify-end"
      )}
    >
      <div
        className={cn(
          "rounded-xl p-4 max-w-[90%]",
          "prose prose-sm dark:prose-invert",
          role === "user"
            ? "bg-primary text-primary-foreground"
            : "bg-card border"
        )}
      >
        {children}
      </div>
    </div>
  );
}
