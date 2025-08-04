
"use client";

import type { ChatSession } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Compass, Plus, Settings } from "lucide-react";
import { Button } from "../ui/button";
import { UserAvatar } from "./user-avatar";
import Link from "next/link";
import { ThemeLogo } from "./theme-logo";
import { motion, AnimatePresence } from "framer-motion";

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
    const sidebarVariants = {
        open: { width: 260, minWidth: 260, transition: { type: "spring", stiffness: 300, damping: 30 } },
        closed: { width: 80, minWidth: 80, transition: { type: "spring", stiffness: 300, damping: 30 } },
    };
    
    const contentVariants = {
        open: { opacity: 1, x: 0, transition: { delay: 0.1, duration: 0.2, ease: "easeOut" } },
        closed: { opacity: 0, x: -10, transition: { duration: 0.1, ease: "easeIn" } }
    };
    
    return (
        <motion.div 
            layout
            variants={sidebarVariants}
            initial={false}
            animate={isSidebarOpen ? "open" : "closed"}
            className="flex-col bg-background text-foreground h-full border-r flex"
        >
            <div className="p-4 flex items-center justify-between h-[65px] flex-shrink-0">
                <div className={cn("flex items-center gap-3", !isSidebarOpen && "justify-center w-full")}>
                     <button onClick={onToggleSidebar} className="flex-shrink-0">
                        <ThemeLogo />
                    </button>
                    <AnimatePresence>
                    {isSidebarOpen && (
                        <motion.span 
                            key="sidebar-title"
                            variants={contentVariants}
                            initial="closed"
                            animate="open"
                            exit="closed"
                            className="font-semibold text-lg"
                        >
                            WinkyAI
                        </motion.span>
                    )}
                    </AnimatePresence>
                </div>
            </div>
            
            <div className={cn("flex-1 overflow-y-auto p-2 space-y-2")}>
                 {!isSidebarOpen && (
                    <div className="flex flex-col items-center space-y-2">
                        <Button onClick={onNewChat} className="justify-center w-full" aria-label="New Chat" variant="ghost" size="icon">
                            <Plus className="w-5 h-5" />
                        </Button>
                         <Link href="/explore">
                            <Button asChild className="justify-center w-full" aria-label="Explore" variant="ghost" size="icon">
                               <Compass className="w-5 h-5" />
                            </Button>
                        </Link>
                         <Link href="/settings">
                            <Button asChild className="justify-center w-full" aria-label="Settings" variant="ghost" size="icon">
                               <Settings className="w-5 h-5" />
                            </Button>
                        </Link>
                    </div>
                 )}

                <AnimatePresence>
                {isSidebarOpen && (
                    <motion.div 
                         key="sidebar-content"
                         variants={contentVariants}
                         initial="closed"
                         animate="open"
                         exit="closed"
                         className="flex flex-col"
                    >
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
                        {chats.length > 0 && <span className="px-3 pt-4 text-xs font-semibold text-muted-foreground block">Chats</span>}
                        <div className="flex flex-col space-y-1">
                            {chats.map((chat, index) => (
                                <motion.button
                                    key={chat.id}
                                    layout
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.05 }}
                                    onClick={() => onChatSelect(chat.id)}
                                    className={cn(
                                        'flex items-center gap-3 w-full text-left px-3 py-2 text-sm truncate rounded-md',
                                        activeChatId === chat.id ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-muted/50'
                                    )}
                                >
                                   {chat.name}
                                </motion.button>
                            ))}
                        </div>
                    </motion.div>
                )}
                </AnimatePresence>
            </div>

            <div className="border-t p-4">
                 <Link href="/profile">
                    <div className={cn("flex items-center gap-3 cursor-pointer", !isSidebarOpen && "justify-center")}>
                        <UserAvatar />
                        <AnimatePresence>
                        {isSidebarOpen && (
                            <motion.div 
                                key="sidebar-profile"
                                variants={contentVariants}
                                initial="closed"
                                animate="open"
                                exit="closed"
                                className="flex flex-col"
                            >
                                <span className="text-sm font-semibold">{userName}</span>
                            </motion.div>
                        )}
                        </AnimatePresence>
                    </div>
                </Link>
            </div>
      </motion.div>
    );
}
