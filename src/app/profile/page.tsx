
"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useState } from "react";

export default function ProfilePage() {
    const { toast } = useToast();
    const [name, setName] = useState("WinkyX User");
    const [email, setEmail] = useState("user@example.com");

    const handleSaveChanges = (e: React.FormEvent) => {
        e.preventDefault();
        toast({
            title: "Profile Updated",
            description: "Your changes have been saved successfully.",
        });
    }

    return (
        <div className="flex items-center justify-center min-h-screen bg-background p-4">
            <Card className="w-full max-w-2xl">
                <CardHeader className="text-center">
                    <div className="flex justify-center mb-4">
                        <Avatar className="w-24 h-24 border-2 border-primary">
                            <AvatarImage src="https://placehold.co/100x100.png" alt="User Avatar" />
                            <AvatarFallback>WU</AvatarFallback>
                        </Avatar>
                    </div>
                    <CardTitle>User Profile</CardTitle>
                    <CardDescription>View and edit your profile information.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form className="space-y-6" onSubmit={handleSaveChanges}>
                        <div className="space-y-2">
                            <Label htmlFor="name">Name</Label>
                            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                        </div>
                        
                        <div className="flex justify-between items-center pt-4">
                            <Link href="/">
                                <Button type="button" variant="outline">Back to Chat</Button>
                            </Link>
                            <Button type="submit">Save Changes</Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
