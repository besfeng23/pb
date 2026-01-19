'use server';

/**
 * @fileOverview Implements web retrieval with citations for the agent.
 *
 * - webRetrievalWithCitations - A function that retrieves information from the web and provides citations.
 * - WebRetrievalWithCitationsInput - The input type for the webRetrievalWithCitations function.
 * - WebRetrievalWithCitationsOutput - The return type for the webRetrievalWithCitations function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const WebRetrievalWithCitationsInputSchema = z.object({
  query: z.string().describe('The query to use for web retrieval.'),
});

export type WebRetrievalWithCitationsInput = z.infer<typeof WebRetrievalWithCitationsInputSchema>;

const WebRetrievalWithCitationsOutputSchema = z.object({
  answer: z.string().describe('The answer to the query with citations.'),
});

export type WebRetrievalWithCitationsOutput = z.infer<typeof WebRetrievalWithCitationsOutputSchema>;

export async function webRetrievalWithCitations(
  input: WebRetrievalWithCitationsInput
): Promise<WebRetrievalWithCitationsOutput> {
  return webRetrievalWithCitationsFlow(input);
}

const webRetrievalWithCitationsPrompt = ai.definePrompt({
  name: 'webRetrievalWithCitationsPrompt',
  input: {schema: WebRetrievalWithCitationsInputSchema},
  output: {schema: WebRetrievalWithCitationsOutputSchema},
  prompt: `Answer the following question using web retrieval and provide citations for your answer.\n\nQuestion: {{{query}}}`,
  config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_ONLY_HIGH',
      },
    ],
  },
});

const webRetrievalWithCitationsFlow = ai.defineFlow(
  {
    name: 'webRetrievalWithCitationsFlow',
    inputSchema: WebRetrievalWithCitationsInputSchema,
    outputSchema: WebRetrievalWithCitationsOutputSchema,
  },
  async input => {
    const {output} = await webRetrievalWithCitationsPrompt(input);
    return output!;
  }
);
