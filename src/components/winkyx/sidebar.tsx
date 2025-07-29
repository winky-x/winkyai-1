
"use client";

import { ChatSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Plus, MessageSquare, User } from "lucide-react";
import Image from "next/image";
import { Button } from "../ui/button";
import { UserAvatar } from "./user-avatar";

type SidebarProps = {
    isSidebarOpen: boolean;
    chats: ChatSession[];
    activeChatId: string | null;
    onNewChat: () => void;
    onChatSelect: (id: string) => void;
    onToggleSidebar: () => void;
};

export function Sidebar({ isSidebarOpen, chats, activeChatId, onNewChat, onChatSelect, onToggleSidebar }: SidebarProps) {
    return (
        <div className={cn(
            "flex flex-col bg-background text-foreground border-r transition-all duration-300 ease-in-out",
            isSidebarOpen ? "w-80 min-w-[320px]" : "w-20 min-w-[80px]"
        )}>
            <div className="p-4 flex items-center justify-between border-b h-[65px]">
                <div className={cn("flex items-center gap-3", !isSidebarOpen && "justify-center w-full")}>
                     <button onClick={onToggleSidebar} className="flex-shrink-0">
                        <Image src="/logo-black.png" alt="WinkyX Logo" width={24} height={24} className="dark:hidden" />
                        <Image src="/logo.png" alt="WinkyX Logo" width={24} height={24} className="hidden dark:inline" />
                    </button>
                    {isSidebarOpen && (
                         <Button variant="ghost" className="w-full justify-start gap-2" onClick={onNewChat}>
                            <Plus /> New Chat
                        </Button>
                    )}
                </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                 {!isSidebarOpen && (
                    <button
                        onClick={onNewChat}
                        className={cn(
                            'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md hover:bg-muted justify-center'
                        )}
                        aria-label="New Chat"
                    >
                        <Plus className="w-4 h-4" />
                    </button>
                 )}

                {isSidebarOpen && chats.length > 0 && <span className="px-3 pt-4 text-xs font-semibold text-muted-foreground">Chats</span>}

                <div className="flex flex-col space-y-1">
                    {isSidebarOpen ? (
                        chats.map(chat => (
                            <button
                                key={chat.id}
                                onClick={() => onChatSelect(chat.id)}
                                className={cn(
                                    'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md',
                                    activeChatId === chat.id ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-muted'
                                )}
                            >
                               <MessageSquare className="w-4 h-4" /> {chat.name}
                            </button>
                        ))
                    ) : (
                        chats.map(chat => (
                            <button key={chat.id} onClick={() => onChatSelect(chat.id)} className="p-2 rounded-full hover:bg-muted mx-auto block" aria-label={chat.name}>
                                <MessageSquare className="w-5 h-5"/>
                            </button>
                        ))
                    )}
                </div>
            </div>

            <div className="border-t p-4">
                 <div className={cn("flex items-center gap-3", !isSidebarOpen && "justify-center")}>
                    <UserAvatar />
                    {isSidebarOpen && (
                        <div className="flex flex-col">
                            <span className="text-sm font-semibold">User</span>
                        </div>
                    )}
                </div>
            </div>
      </div>
    );
}
