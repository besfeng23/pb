'use server';

/**
 * @fileOverview Creates a custom agent from a template, with isolated namespaces and vector collections.
 *
 * - createCustomAgent - A function that handles the creation of a custom agent.
 * - CreateCustomAgentInput - The input type for the createCustomAgent function.
 * - CreateCustomAgentOutput - The return type for the createCustomAgent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CreateCustomAgentInputSchema = z.object({
  templateName: z.string().describe('The name of the agent template to use.'),
  agentName: z.string().describe('The name of the new custom agent.'),
  description: z.string().describe('A description of the new custom agent.'),
  systemPrompt: z.string().optional().describe('The system prompt for the new agent.'),
  behaviorRules: z.string().optional().describe('The behavior rules for the new agent.'),
  domainConstraints: z.string().optional().describe('The domain constraints for the new agent.'),
});

export type CreateCustomAgentInput = z.infer<typeof CreateCustomAgentInputSchema>;

const CreateCustomAgentOutputSchema = z.object({
  agentId: z.string().describe('The ID of the newly created agent.'),
  message: z.string().describe('A message confirming the agent creation.'),
});

export type CreateCustomAgentOutput = z.infer<typeof CreateCustomAgentOutputSchema>;

export async function createCustomAgent(input: CreateCustomAgentInput): Promise<CreateCustomAgentOutput> {
  return createCustomAgentFlow(input);
}

const prompt = ai.definePrompt({
  name: 'createCustomAgentPrompt',
  input: {schema: CreateCustomAgentInputSchema},
  output: {schema: CreateCustomAgentOutputSchema},
  prompt: `You are an agent creation assistant.  Create a new agent based on the following information.

  Template Name: {{{templateName}}}
  Agent Name: {{{agentName}}}
  Description: {{{description}}}
  System Prompt: {{{systemPrompt}}}
  Behavior Rules: {{{behaviorRules}}}
  Domain Constraints: {{{domainConstraints}}}

  Create a new agent with the given name, description, and settings.  Return the new agent's ID and a confirmation message.
  Isolate the new agent's namespace and vector collection.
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

const createCustomAgentFlow = ai.defineFlow(
  {
    name: 'createCustomAgentFlow',
    inputSchema: CreateCustomAgentInputSchema,
    outputSchema: CreateCustomAgentOutputSchema,
  },
  async input => {
    // Here, you would typically interact with a database or service to create the new agent.
    // This is a placeholder for the actual agent creation logic.
    // For now, we'll just return a dummy agent ID and a confirmation message.

    const {output} = await prompt(input);

    // In a real implementation, you would:
    // 1. Create a new agent in your database or agent management system.
    // 2. Generate a unique ID for the agent.
    // 3. Configure the agent with the provided settings (system prompt, behavior rules, etc.).
    // 4. Set up isolated namespaces and vector collections for the agent.

    return {
      agentId: 'dummy-agent-id-' + input.agentName + '-' + Date.now(),
      message: `Agent "${input.agentName}" created successfully from template "${input.templateName}".`, //confirmationMessage,
      ...(output || {}), // Spread the output from the prompt, but prefer hardcoded values
    };
  }
);
