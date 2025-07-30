
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Compass, Lightbulb, Rocket } from "lucide-react";
import Link from "next/link";

export default function ExplorePage() {
    const features = [
        {
            icon: <Compass className="w-8 h-8 text-primary" />,
            title: "Deep Research",
            description: "Go beyond surface-level answers. Leverage AI to conduct in-depth analysis and synthesis on any topic.",
            link: "/chat?prompt=Deep+Research"
        },
        {
            icon: <Rocket className="w-8 h-8 text-primary" />,
            title: "Instant Search",
            description: "Get immediate, real-time answers to your questions, powered by the latest information from the web.",
            link: "/chat?prompt=Search"
        },
        {
            icon: <Lightbulb className="w-8 h-8 text-primary" />,
            title: "Creative Ideas",
            description: "Brainstorm, write, and create with an AI partner that helps you unlock your imagination.",
            link: "/chat?prompt=Generate+a+story"
        }
    ];

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 md:p-8">
            <div className="text-center mb-12">
                <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Explore What's Possible</h1>
                <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
                    Discover the powerful features that make WinkyAI your ultimate AI companion for research, creativity, and more.
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full">
                {features.map((feature, index) => (
                    <Card key={index} className="flex flex-col">
                        <CardHeader className="items-center text-center">
                            <div className="p-4 bg-primary/10 rounded-full mb-4">
                                {feature.icon}
                            </div>
                            <CardTitle>{feature.title}</CardTitle>
                            <CardDescription className="pt-2">{feature.description}</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow flex items-end justify-center">
                           <Link href={feature.link}>
                            <Button>Try Now</Button>
                           </Link>
                        </CardContent>
                    </Card>
                ))}
            </div>
             <div className="mt-16 text-center">
                <Link href="/">
                    <Button variant="outline">Back to Chat</Button>
                </Link>
            </div>
        </div>
    );
}
