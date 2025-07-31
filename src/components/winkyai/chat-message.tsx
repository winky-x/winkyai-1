
import { cn } from "@/lib/utils";
import ReactMarkdown from 'react-markdown';
import { Button } from "../ui/button";
import { Copy, RefreshCw, Speaker } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Message } from "@/lib/types";
import { FilePreview } from "./file-preview";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";


const MessageActionBar = ({ onCopy, onRegenerate, onSpeak }: { onCopy: () => void, onRegenerate: () => void, onSpeak: () => void }) => {
    return (
        <div className="relative mt-2 flex items-center gap-1 transition-opacity">
            <Button variant="ghost" size="icon" className="w-7 h-7" onClick={onCopy} aria-label="Copy message">
                <Copy className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon" className="w-7 h-7" onClick={onRegenerate} aria-label="Regenerate response">
                <RefreshCw className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon" className="w-7 h-7" onClick={onSpeak} aria-label="Speak message">
                <Speaker className="w-4 h-4 text-muted-foreground" />
            </Button>
        </div>
    );
};


export function ChatMessage({ message, children, onSpeak, onRegenerate }: { message: Message, children?: React.ReactNode, onSpeak: () => void, onRegenerate: () => void }) {
  const { role, content, file } = message;
  const isUser = role === 'user';
  const { toast } = useToast();

  const handleCopy = () => {
    navigator.clipboard.writeText(content).then(() => {
        toast({ title: "Copied to clipboard!" });
    }).catch(err => {
        toast({ variant: "destructive", title: "Failed to copy", description: "Could not copy text to clipboard." });
    });
  }

  return (
    <div
      className={cn(
        "group flex items-start gap-3 my-2 w-full",
        isUser ? "justify-end" : "justify-start"
      )}
    >
        <div className={cn("max-w-[90%] flex flex-col", isUser ? "items-end" : "items-start")}>
            <div className={cn(
                "relative px-4 py-2 rounded-2xl break-words",
                 isUser ? "bg-muted text-foreground" : "bg-transparent"
                )}
            >
                {file && (
                    <div className="mb-2">
                        <FilePreview file={file} />
                    </div>
                )}
                {children ? (
                     <div>{children}</div>
                ) : (
                    <div className="prose dark:prose-invert prose-p:whitespace-pre-wrap prose-p:leading-relaxed prose-p:my-2 prose-h1:text-2xl prose-h1:font-bold prose-h1:my-4 prose-h2:text-xl prose-h2:font-bold prose-h2:my-3 prose-h3:text-lg prose-h3:font-bold prose-h3:my-2">
                        <ReactMarkdown
                            components={{
                                table: ({node, ...props}) => <div className="not-prose"><Table className="my-4" {...props} /></div>,
                                thead: ({node, ...props}) => <TableHeader {...props} />,
                                tbody: ({node, ...props}) => <TableBody {...props} />,
                                tr: ({node, ...props}) => <TableRow {...props} />,
                                th: ({node, ...props}) => <TableHead {...props} />,
                                td: ({node, ...props}) => <TableCell {...props} />,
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
                    </div>
                )}
                 {!isUser && content && (
                    <MessageActionBar onCopy={handleCopy} onRegenerate={onRegenerate} onSpeak={onSpeak} />
                )}
            </div>
        </div>
    </div>
  );
}
