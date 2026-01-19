'use server';
/**
 * @fileOverview Extracts key information (facts, preferences, commitments, people/places) from conversations and stores them as durable 'memories'.
 *
 * - extractMemoriesFromConversation - A function that handles the memory extraction process.
 * - ExtractMemoriesFromConversationInput - The input type for the extractMemoriesFromConversation function.
 * - ExtractMemoriesFromConversationOutput - The return type for the extractMemoriesFromConversation function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractMemoriesFromConversationInputSchema = z.object({
  conversationText: z
    .string()
    .describe('The complete text of the conversation to extract memories from.'),
});
export type ExtractMemoriesFromConversationInput = z.infer<
  typeof ExtractMemoriesFromConversationInputSchema
>;

const MemorySchema = z.object({
  type: z.string().describe('The type of memory (fact, preference, commitment, person, place).'),
  content: z.string().describe('The actual content of the memory.'),
  relevance: z
    .number()
    .min(0)
    .max(1)
    .describe('A score indicating the relevance of the memory to the overall conversation.'),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("A score from 0 to 1 indicating the AI's confidence in the accuracy of the extracted memory."),
  sourceMessage: z
    .string()
    .optional()
    .describe('The specific message from which this memory was extracted.'),
});

const ExtractMemoriesFromConversationOutputSchema = z.object({
  memories: z.array(MemorySchema).describe('The extracted memories from the conversation.'),
});
export type ExtractMemoriesFromConversationOutput = z.infer<
  typeof ExtractMemoriesFromConversationOutputSchema
>;

export async function extractMemoriesFromConversation(
  input: ExtractMemoriesFromConversationInput
): Promise<ExtractMemoriesFromConversationOutput> {
  return extractMemoriesFromConversationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractMemoriesFromConversationPrompt',
  input: {schema: ExtractMemoriesFromConversationInputSchema},
  output: {schema: ExtractMemoriesFromConversationOutputSchema},
  prompt: `You are an AI assistant designed to extract key memories from conversations.

  Given the following conversation text, identify and extract relevant facts, preferences,
  commitments, people, and places mentioned. For each extracted memory, do the following:
  1. Classify its type ('fact', 'preference', 'commitment', 'person', 'place').
  2. Summarize its content.
  3. Assign a relevance score (0-1) based on its importance to the overall conversation.
  4. Assign a confidence score (0-1) based on how certain you are about the accuracy of the extracted information.
  5. Try to include a snippet from the original message as the source.

  Conversation Text:
  {{conversationText}}

  Format your output as a JSON array of memories, each with 'type', 'content', 'relevance', 'confidence', and 'sourceMessage' fields.
  Ensure that the output can be parsed by Javascript. Do not include any other text outside of the JSON array.

  Example:
  [
    {
      "type": "fact",
      "content": "The user is planning a trip to Paris next week.",
      "relevance": 0.8,
      "confidence": 0.9,
      "sourceMessage": "I'm planning a trip to Paris next week."
    },
    {
      "type": "preference",
      "content": "The user prefers Italian food.",
      "relevance": 0.6,
      "confidence": 1.0,
      "sourceMessage": "I really like Italian food."
    }
  ]
  `,
  config: {
    safetySettings: [
      {
        category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
        threshold: 'BLOCK_ONLY_HIGH',
      },
    ],
  },
});

const extractMemoriesFromConversationFlow = ai.defineFlow(
  {
    name: 'extractMemoriesFromConversationFlow',
    inputSchema: ExtractMemoriesFromConversationInputSchema,
    outputSchema: ExtractMemoriesFromConversationOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
