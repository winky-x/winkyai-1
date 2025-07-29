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
        "flex items-start gap-4 my-4 w-full"
      )}
    >
      <div
        className={cn(
          "p-4 max-w-[90%]",
          "prose prose-sm dark:prose-invert",
          role === "user"
            ? "bg-primary text-primary-foreground ml-auto rounded-l-xl rounded-t-xl"
            : "bg-secondary text-secondary-foreground rounded-r-xl rounded-t-xl"
        )}
      >
        {children}
      </div>
    </div>
  );
}
