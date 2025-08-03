
import { Loader } from 'lucide-react';
import { Skeleton } from '../ui/skeleton';
import type { ResearchData } from '@/lib/types';
import { CheckCircle2 } from 'lucide-react';

type ResearchInProgressProps = {
  researchData?: Partial<ResearchData>;
};

export function ResearchInProgress({ researchData }: ResearchInProgressProps) {

  const plan = researchData?.plan || [];
  const hasPlan = plan.length > 0;

  return (
    <div className="flex flex-col gap-4 p-4 rounded-lg bg-muted/50 w-full max-w-md">
        <div className="flex items-center gap-3">
            {hasPlan ? (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
            ) : (
                <Loader className="w-5 h-5 animate-spin text-primary" />
            )}
            <h3 className="font-semibold text-foreground">{hasPlan ? "Executing Research Plan" : "Thinking..."}</h3>
        </div>
        
        <p className="text-sm text-muted-foreground">
           {hasPlan 
             ? "I'm conducting in-depth research based on the following plan:" 
             : "I'm analyzing your request to create the optimal research plan..."}
        </p>

        <div className="space-y-2 text-sm text-muted-foreground">
            {hasPlan ? (
                <ul className="list-disc list-outside pl-5 space-y-1">
                    {plan.map((item, index) => (
                        <li key={index}>{item}</li>
                    ))}
                </ul>
            ) : (
                <>
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-[90%]" />
                    <Skeleton className="h-4 w-[80%]" />
                </>
            )}
        </div>
      
        <div className="relative w-full h-2 bg-primary/20 rounded-full overflow-hidden mt-2">
            <div className="absolute top-0 left-0 h-full bg-primary animate-indeterminate-progress rounded-full"></div>
        </div>

        <style jsx>{`
            @keyframes indeterminate-progress {
                0% {
                    transform: translateX(-100%) scaleX(0.1);
                }
                 50% {
                    transform: translateX(0) scaleX(0.8);
                }
                100% {
                    transform: translateX(100%) scaleX(0.1);
                }
            }
            .animate-indeterminate-progress {
                transform-origin: left;
                animation: indeterminate-progress 2s ease-in-out infinite;
            }
        `}</style>
    </div>
  );
}
