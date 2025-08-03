import { Loader, CheckCircle2 } from 'lucide-react';
import { Skeleton } from '../ui/skeleton';
import type { ResearchData } from '@/lib/types';
import { motion } from 'framer-motion';

type ResearchInProgressProps = {
  researchData?: Partial<ResearchData>;
};

export function ResearchInProgress({ researchData }: ResearchInProgressProps) {
  const plan = researchData?.plan || [];
  const hasPlan = plan.length > 0;

  return (
    <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col gap-4 p-4 rounded-lg bg-muted/50 w-full max-w-md"
    >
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
                <motion.ul 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="list-disc list-outside pl-5 space-y-1"
                >
                    {plan.map((item, index) => (
                        <motion.li 
                            key={index}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                        >
                          {item}
                        </motion.li>
                    ))}
                </motion.ul>
            ) : (
                <>
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-[90%]" />
                    <Skeleton className="h-4 w-[80%]" />
                </>
            )}
        </div>
      
        <div className="relative w-full h-2 bg-primary/20 rounded-full overflow-hidden mt-2">
            <motion.div 
                className="absolute top-0 left-0 h-full bg-primary rounded-full"
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{
                    repeat: Infinity,
                    duration: 2,
                    ease: "linear",
                    repeatType: "loop"
                }}
                style={{ width: '50%' }}
            />
        </div>
    </motion.div>
  );
}
