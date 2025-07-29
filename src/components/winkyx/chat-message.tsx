import { cn } from "@/lib/utils";
import { WinkyXAvatar } from "./winky-x-avatar";
import { UserAvatar } from "./user-avatar";
import ReactMarkdown from 'react-markdown';
import { Button } from "../ui/button";
import { Speaker } from "lucide-react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export function ChatMessage({ message, children, onSpeak }: { message: Message, children?: React.ReactNode, onSpeak: () => void }) {
  const { role, content } = message;
  const isUser = role === 'user';

  return (
    <div
      className={cn(
        "flex items-start gap-4 my-4",
      )}
    >
        <div className="flex-shrink-0 w-8">
            {isUser ? <UserAvatar /> : <WinkyXAvatar />}
        </div>
        <div className="flex-1 pt-1 group">
            {children ? (
                <div className={cn(
                    "px-4 py-2 rounded-2xl inline-block",
                    isUser ? "bg-primary text-primary-foreground" : "bg-muted"
                    )}
                >
                    {children}
                </div>
            ) : (
                <div className="relative">
                     <ReactMarkdown
                        components={{
                            h1: ({node, ...props}) => <h1 className="text-2xl font-bold my-4" {...props} />,
                            h2: ({node, ...props}) => <h2 className="text-xl font-bold my-3" {...props} />,
                            p: ({node, ...props}) => <p className="whitespace-pre-wrap leading-relaxed my-2" {...props} />,
                            code: ({node, inline, className, children, ...props}) => {
                            return !inline ? (
                                <div className="my-4 rounded-md bg-black/80 text-white border">
                                <pre className="p-3 overflow-x-auto"><code className={className} {...props}>{children}</code></pre>
                                </div>
                            ) : (
                                <code className="bg-muted/50 px-1.5 py-0.5 rounded-sm font-mono text-sm" {...props}>{children}</code>
                            )
                            }
                        }}
                    >
                        {content}
                    </ReactMarkdown>
                    {!isUser && content && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="absolute -top-2 -right-2 w-7 h-7 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={onSpeak}
                            aria-label="Speak this message"
                        >
                            <Speaker className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            )}
        </div>
    </div>
  );
}
