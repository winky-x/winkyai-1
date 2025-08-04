
import { cn } from "@/lib/utils";
import ReactMarkdown from 'react-markdown';
import { Button } from "../ui/button";
import { Copy, RefreshCw, Speaker, ExternalLink, Cpu, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Message, ModelUsage } from "@/lib/types";
import { FilePreview } from "./file-preview";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import Link from "next/link";
import { Badge } from "../ui/badge";
import { ResearchInProgress } from "./research-in-progress";
import remarkGfm from 'remark-gfm';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { motion } from "framer-motion";
import { useTypewriter } from "@/hooks/use-typewriter";


const MessageActionBar = ({ onCopy, onRegenerate, onSpeak }: { onCopy: () => void, onRegenerate: () => void, onSpeak: () => void }) => {
    return (
        <div className="relative mt-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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

const SourceCard = ({ href, children }: { href: string, children: React.ReactNode[] }) => {
    const title = children[0]?.toString() || 'Source';
    return (
        <Link href={href} target="_blank" rel="noopener noreferrer" className="not-prose block my-2 border rounded-lg hover:bg-muted/50 transition-colors">
            <div className="p-4 flex items-center gap-4">
                 <div className="flex-shrink-0 h-10 w-10 bg-secondary rounded-md flex items-center justify-center">
                    <ExternalLink className="w-5 h-5 text-secondary-foreground"/>
                 </div>
                 <div className="flex-1 min-w-0">
                     <p className="font-semibold text-sm truncate">{title}</p>
                     <p className="text-xs text-muted-foreground truncate">{href}</p>
                 </div>
            </div>
        </Link>
    )
}

const DebugFooter = ({ modelUsage }: { modelUsage?: ModelUsage }) => {
    if (!modelUsage || !modelUsage.modelUsed) return null;

    return (
        <TooltipProvider>
            <div className="mt-4 pt-2 border-t border-dashed text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-green-500" />
                    <span>Model Used: <span className="font-semibold text-foreground">{modelUsage.modelUsed}</span></span>
                </div>
                {modelUsage.failedModels && modelUsage.failedModels.length > 0 && (
                     <div className="flex items-center gap-2 mt-1">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div className="flex items-center gap-2 cursor-default">
                                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                                    <span>{modelUsage.failedModels.length} model(s) failed.</span>
                                </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" align="start">
                                <div className="p-1">
                                    <p className="font-semibold">Failed Models:</p>
                                    <ul className="list-disc list-inside">
                                        {modelUsage.failedModels.map(m => <li key={m}>{m}</li>)}
                                    </ul>
                                </div>
                            </TooltipContent>
                        </Tooltip>
                    </div>
                )}
            </div>
        </TooltipProvider>
    )
}

const ThinkingAnimation = () => (
    <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="flex items-center gap-2"
    >
        <span className="waveform-bar" style={{ animationDelay: '0.1s' }} />
        <span className="waveform-bar" style={{ animationDelay: '0.2s' }} />
        <span className="waveform-bar" style={{ animationDelay: '0.3s' }} />
        <span className="waveform-bar" style={{ animationDelay: '0.4s' }} />
    </motion.div>
);


const AssistantMessageContent = ({ message }: { message: Message }) => {
    const { state, researchData, content, aiMode } = message;
    const displayText = useTypewriter(content, state === 'complete');
    
    const markdownContent = (state === 'complete' && researchData?.report) ? researchData.report : displayText;

    if (state !== 'complete' && !content) {
        if (aiMode === 'deep-research') {
             return <ResearchInProgress researchData={researchData} />;
        }
        return <ThinkingAnimation />;
    }
  
    const CodeBlock = ({ node, inline, className, children, ...props }: any) => {
      const { toast } = useToast();
      const match = /language-(\w+)/.exec(className || '');
      const codeString = String(children).replace(/\n$/, '');
  
      const handleCodeCopy = () => {
        navigator.clipboard.writeText(codeString).then(() => {
            toast({ title: "Copied to clipboard!" });
        }).catch(err => {
            toast({ variant: "destructive", title: "Failed to copy" });
        });
      }
      
      return !inline && match ? (
        <div className="my-4 rounded-md bg-muted dark:bg-black/80 border dark:border-zinc-700 not-prose">
          <div className="flex items-center justify-between px-3 py-1.5 border-b dark:border-zinc-700">
               <span className="text-xs text-muted-foreground">{match[1]}</span>
              <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="w-7 h-7" onClick={handleCodeCopy}>
                      <Copy className="w-4 h-4 text-muted-foreground" />
                  </Button>
              </div>
          </div>
          <SyntaxHighlighter
            style={vscDarkPlus}
            language={match[1]}
            PreTag="div"
            {...props}
            customStyle={{ margin: 0, padding: '1rem', background: 'transparent' }}
            codeTagProps={{ style: { fontFamily: 'var(--font-mono)' } }}
          >
            {codeString}
          </SyntaxHighlighter>
        </div>
      ) : (
        <code className="bg-muted/50 dark:bg-zinc-700/50 px-1.5 py-0.5 rounded-sm font-mono text-sm" {...props}>
          {children}
        </code>
      );
    };
  
    return (
      <div className="prose dark:prose-invert prose-p:whitespace-pre-wrap prose-p:leading-relaxed prose-p:my-2 prose-h1:text-2xl prose-h1:font-bold prose-h1:my-4 prose-h2:text-xl prose-h2:font-bold prose-h2:my-3 prose-h3:text-lg prose-h3:font-bold prose-h3:my-2">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            table: ({ node, ...props }) => <div className="not-prose overflow-x-auto"><Table className="my-4" {...props} /></div>,
            thead: ({ node, ...props }) => <TableHeader {...props} />,
            tbody: ({ node, ...props }) => <TableBody {...props} />,
            tr: ({ node, ...props }) => <TableRow {...props} />,
            th: ({ node, ...props }) => <TableHead {...props} />,
            td: ({ node, ...props }) => <TableCell {...props} />,
            code: CodeBlock,
            a: ({ node, ...props }) => {
              if (props.children?.[0]?.toString().startsWith('CARD:')) {
                const title = props.children[0].toString().substring(5);
                return <SourceCard href={props.href!} children={[title]} />;
              }
              if (props.href && typeof window !== 'undefined' && props.href.startsWith(window.location.origin)) {
                return <Link href={props.href}>{props.children}</Link>
              }
              return <Badge asChild variant="secondary" className="not-prose"><a {...props} target="_blank" rel="noopener noreferrer">{props.children}</a></Badge>
            }
          }}
        >
          {markdownContent}
        </ReactMarkdown>
      </div>
    );
  };


export function ChatMessage({ message, onSpeak, onRegenerate }: { message: Message, onSpeak: () => void, onRegenerate: () => void }) {
  const { role, content, file, state, modelUsage } = message;
  const isUser = role === 'user';
  const { toast } = useToast();

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
        toast({ title: "Copied to clipboard!" });
    }).catch(err => {
        toast({ variant: "destructive", title: "Failed to copy", description: "Could not copy text to clipboard." });
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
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

                {isUser ? <div className="whitespace-pre-wrap">{content}</div> : <AssistantMessageContent message={message} />}

                 {!isUser && content && state === 'complete' && (
                    <MessageActionBar onCopy={() => handleCopy(content)} onRegenerate={onRegenerate} onSpeak={onSpeak} />
                )}
                {!isUser && state === 'complete' && (
                    <DebugFooter modelUsage={modelUsage} />
                )}
            </div>
        </div>
    </motion.div>
  );
}
