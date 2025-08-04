
import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

// Initialize Genkit and its plugins
genkit({
  plugins: [googleAI()],
  logLevel: 'debug',
  enableTracingAndMetrics: true,
});

// Import flows that should be exposed as API endpoints
import '@/ai/flows/generate-smart-response';
import '@/ai/flows/extract-text-from-file';
import '@/ai/flows/text-to-speech';
// Note: Other flows are used internally by these and don't need to be exported here.

export { dev, GET, POST } from '@genkit-ai/next';
