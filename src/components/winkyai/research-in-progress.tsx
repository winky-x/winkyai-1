
import { Loader } from 'lucide-react';
import { Skeleton } from '../ui/skeleton';

export function ResearchInProgress() {

  return (
    <div className="flex flex-col gap-4 p-4 rounded-lg bg-muted/50 w-full">
        <div className="flex items-center gap-3">
            <Loader className="w-5 h-5 animate-spin text-primary" />
            <h3 className="font-semibold text-foreground">Thinking...</h3>
        </div>
        
        <p className="text-sm text-muted-foreground">
           I'm conducting in-depth research to provide you with the most comprehensive answer. Here's my plan:
        </p>

        <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[90%]" />
            <Skeleton className="h-4 w-[80%]" />
            <Skeleton className="h-4 w-[95%]" />
        </div>
      
        <div className="relative w-full h-2 bg-primary/20 rounded-full overflow-hidden mt-2">
            <div className="absolute top-0 left-0 h-full bg-primary animate-indeterminate-progress rounded-full"></div>
        </div>

        <style jsx>{`
            @keyframes indeterminate-progress {
                0% {
                    transform: translateX(-100%);
                }
                100% {
                    transform: translateX(250%);
                }
            }
            .animate-indeterminate-progress {
                animation: indeterminate-progress 2s ease-in-out infinite;
            }
        `}</style>
    </div>
  );
}
