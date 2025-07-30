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
import * as pdfjs from 'pdf-parse';

const ExtractTextFromFileInputSchema = z.object({
  fileDataUri: z
    .string()
    .describe(
      "A file (image, PDF, etc.) as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractTextFromFileInput = z.infer<typeof ExtractTextFromFileInputSchema>;

const ExtractTextFromFileOutputSchema = z.object({
  extractedText: z.string().describe('The text extracted from the file.'),
});
export type ExtractTextFromFileOutput = z.infer<typeof ExtractTextFromFileOutputSchema>;

export async function extractTextFromFile(input: ExtractTextFromFileInput): Promise<ExtractTextFromFileOutput> {
  return extractTextFromFileFlow(input);
}

const extractTextPrompt = ai.definePrompt({
  name: 'extractTextPrompt',
  input: {schema: z.object({
    fileDataUri: z.string(),
    contextText: z.string().optional(),
  })},
  output: {schema: ExtractTextFromFileOutputSchema},
  prompt: `You are an expert at extracting text and information from documents and images.
  Extract all the text from the provided file.
  {{#if contextText}}
  Here is the text extracted from a PDF. Please just return this text as your output.
  PDF Content: {{{contextText}}}
  {{else}}
  Here is the file: {{media url=fileDataUri}}
  {{/if}}

  Return the extracted text in the "extractedText" field.
  `,
});

const extractTextFromFileFlow = ai.defineFlow(
  {
    name: 'extractTextFromFileFlow',
    inputSchema: ExtractTextFromFileInputSchema,
    outputSchema: ExtractTextFromFileOutputSchema,
  },
  async (input) => {
    const { fileDataUri } = input;
    const mimeType = fileDataUri.substring(fileDataUri.indexOf(':') + 1, fileDataUri.indexOf(';'));
    
    let promptInput: { fileDataUri: string, contextText?: string } = { fileDataUri };

    if (mimeType === 'application/pdf') {
        const base64Data = fileDataUri.substring(fileDataUri.indexOf(',') + 1);
        const pdfBuffer = Buffer.from(base64Data, 'base64');
        const data = await pdfjs(pdfBuffer);
        promptInput.contextText = data.text;
    }

    const { output } = await extractTextPrompt(promptInput);
    return output!;
  }
);
