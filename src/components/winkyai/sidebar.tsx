
"use client";

import type { ChatSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Compass, Menu, Plus, Search, Settings, X } from "lucide-react";
import Image from "next/image";
import { Button } from "../ui/button";
import { UserAvatar } from "./user-avatar";
import Link from "next/link";

type SidebarProps = {
    isSidebarOpen: boolean;
    chats: ChatSession[];
    activeChatId: string | null;
    onNewChat: () => void;
    onChatSelect: (id: string) => void;
    onToggleSidebar: () => void;
    userName: string;
};

export function Sidebar({ isSidebarOpen, chats, activeChatId, onNewChat, onChatSelect, onToggleSidebar, userName }: SidebarProps) {
    return (
        <div className={cn(
            "flex-col bg-background text-foreground transition-all duration-300 ease-in-out h-full border-r",
            isSidebarOpen ? "w-[260px] min-w-[260px] flex" : "w-0 min-w-0 hidden md:flex md:w-20 md:min-w-[80px]"
        )}>
            <div className="p-4 flex items-center justify-between h-[65px]">
                <div className={cn("flex items-center gap-3", !isSidebarOpen && "justify-center w-full")}>
                     <button onClick={onToggleSidebar} className="flex-shrink-0">
                        <Image src="/logo-black.png" alt="WinkyAI Logo" width={24} height={24} className="dark:hidden" />
                        <Image src="/logo.png" alt="WinkyAI Logo" width={24} height={24} className="hidden dark:inline" />
                    </button>
                    {isSidebarOpen && <span className="font-semibold text-lg">WinkyAI</span>}
                </div>
                 {isSidebarOpen && (
                    <Button variant="ghost" size="icon" onClick={onToggleSidebar} className="flex-shrink-0">
                        <X className="w-5 h-5" />
                    </Button>
                 )}
            </div>
            
            <div className={cn("flex-1 overflow-y-auto p-2 space-y-2")}>
                 {!isSidebarOpen && (
                    <div className="flex flex-col items-center space-y-2">
                        <Button
                            onClick={onToggleSidebar}
                            className={cn(
                                'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md active:bg-muted justify-center'
                            )}
                            aria-label="Open Sidebar"
                            variant="ghost"
                        >
                            <Menu className="w-5 h-5" />
                        </Button>
                        <Button
                            onClick={onNewChat}
                            className={cn(
                                'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md active:bg-muted justify-center'
                            )}
                            aria-label="New Chat"
                            variant="ghost"
                        >
                            <Plus className="w-4 h-4" />
                        </Button>
                         <Link href="/explore">
                            <Button
                                className={cn('flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md active:bg-muted justify-center')}
                                aria-label="Explore"
                                variant="ghost"
                            >
                                <Compass className="w-4 h-4" />
                            </Button>
                        </Link>
                         <Link href="/settings">
                            <Button
                                className={cn('flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md active:bg-muted justify-center')}
                                aria-label="Settings"
                                variant="ghost"
                            >
                                <Settings className="w-4 h-4" />
                            </Button>
                        </Link>
                    </div>
                 )}

                {isSidebarOpen && (
                    <>
                        <Button variant="ghost" className="w-full justify-start gap-2" onClick={onNewChat}>
                           <Plus /> New Chat
                        </Button>
                         <Link href="/explore">
                            <Button variant="ghost" className="w-full justify-start gap-2">
                               <Compass /> Explore
                            </Button>
                        </Link>
                         <Link href="/settings">
                            <Button variant="ghost" className="w-full justify-start gap-2">
                               <Settings /> Settings
                            </Button>
                        </Link>
                        {chats.length > 0 && <span className="px-3 pt-4 text-xs font-semibold text-muted-foreground">Chats</span>}
                    </>
                )}


                <div className="flex flex-col space-y-1">
                    {isSidebarOpen && chats.map(chat => (
                        <button
                            key={chat.id}
                            onClick={() => onChatSelect(chat.id)}
                            className={cn(
                                'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md',
                                activeChatId === chat.id ? 'bg-primary/10 text-primary font-semibold' : 'active:bg-muted'
                            )}
                        >
                           {chat.name}
                        </button>
                    ))}
                </div>
            </div>

            <div className="border-t p-4">
                 <Link href="/profile">
                    <div className={cn("flex items-center gap-3 cursor-pointer", !isSidebarOpen && "justify-center")}>
                        <UserAvatar />
                        {isSidebarOpen && (
                            <div className="flex flex-col">
                                <span className="text-sm font-semibold">{userName}</span>
                            </div>
                        )}
                    </div>
                </Link>
            </div>
      </div>
    );
}
