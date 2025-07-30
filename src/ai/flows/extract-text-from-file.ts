'use server';
/**
 * @fileOverview A flow to extract text from various file types like images and PDFs.
 *
 * - extractTextFromFile - A function that handles the text extraction process.
 * - ExtractTextFromFileInput - The input type for the extractTextFromFile function.
 * - ExtractTextFromFileOutput - The return type for the extractTextFromFile function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractTextFromFileInputSchema = z.object({
  fileDataUri: z
    .string()
    .describe(
      "A file (image, PDF, etc.) as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractTextFromFileInput = z.infer<typeof ExtractTextFromFileInputSchema>;

const ExtractTextFromFileOutputSchema = z.object({
  extractedText: z.string().describe('The text extracted from the file, or a description of the image.'),
});
export type ExtractTextFromFileOutput = z.infer<typeof ExtractTextFromFileOutputSchema>;

export async function extractTextFromFile(input: ExtractTextFromFileInput): Promise<ExtractTextFromFileOutput> {
  return extractTextFromFileFlow(input);
}

const extractTextPrompt = ai.definePrompt({
  name: 'extractTextPrompt',
  input: {schema: ExtractTextFromFileInputSchema},
  output: {schema: ExtractTextFromFileOutputSchema},
  prompt: `You are an expert at analyzing images and documents.
  Analyze the provided file. If the file is an image, describe what you see in the image, including any people, objects, or scenes. If the file is a document or contains significant text, extract all the text.
  
  Here is the file: {{media url=fileDataUri}}

  Return the description or extracted text in the "extractedText" field.
  `,
});

const extractTextFromFileFlow = ai.defineFlow(
  {
    name: 'extractTextFromFileFlow',
    inputSchema: ExtractTextFromFileInputSchema,
    outputSchema: ExtractTextFromFileOutputSchema,
  },
  async (input) => {
    try {
      const { output } = await extractTextPrompt(input);
      return output!;
    } catch (error: any) {
      console.error("Error in extractTextFromFileFlow:", error);
      if (error.message && error.message.includes('503 Service Unavailable')) {
          return { extractedText: "The AI model is currently overloaded. Please try again in a few moments." };
      }
      // For other errors, re-throw or handle as needed
      throw new Error("Failed to process the file.");
    }
  }
);
