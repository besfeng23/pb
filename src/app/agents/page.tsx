
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AppLayout } from '@/components/dashboard/app-layout';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Bot } from 'lucide-react';
import { createCustomAgentAction } from '@/app/actions';

const agentSchema = z.object({
  agentName: z.string().min(3, { message: 'Agent name must be at least 3 characters.' }),
  description: z.string().min(10, { message: 'Description must be at least 10 characters.' }),
  systemPrompt: z.string().optional(),
  behaviorRules: z.string().optional(),
  domainConstraints: z.string().optional(),
});

type AgentFormValues = z.infer<typeof agentSchema>;

export default function AgentsPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const form = useForm<AgentFormValues>({
    resolver: zodResolver(agentSchema),
    defaultValues: {
      agentName: '',
      description: '',
      systemPrompt: '',
      behaviorRules: '',
      domainConstraints: '',
    },
  });

  const onSubmit = async (values: AgentFormValues) => {
    setIsSubmitting(true);
    try {
      const result = await createCustomAgentAction({
        ...values,
        templateName: 'custom', // Use a default template name
      });
      toast({
        title: 'Agent Created',
        description: result.message,
      });
      form.reset();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error Creating Agent',
        description: error.message || 'An unknown error occurred.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="flex-1 space-y-8 p-4 md:p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="font-headline text-3xl font-bold tracking-tight flex items-center gap-2">
              <Bot className="h-8 w-8" />
              Custom Agents
            </h1>
            <p className="text-muted-foreground">
              Create and manage your own specialized AI agents.
            </p>
          </div>
        </div>

        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
                <Card>
                    <CardHeader>
                        <CardTitle>Create a New Agent</CardTitle>
                        <CardDescription>
                        Define the personality, rules, and constraints for your new agent.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            <FormField
                                control={form.control}
                                name="agentName"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Agent Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., Creative Writer" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="description"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Description</FormLabel>
                                    <FormControl>
                                        <Input placeholder="A short summary of what this agent does." {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <FormField
                            control={form.control}
                            name="systemPrompt"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>System Prompt</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="You are a helpful assistant that specializes in..."
                                        className="min-h-[100px]"
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="behaviorRules"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Behavior Rules</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="1. Always be polite. 2. Never reveal you are an AI..."
                                        className="min-h-[100px]"
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="domainConstraints"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Domain Constraints</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="Only answer questions about science and technology."
                                        className="min-h-[100px]"
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </CardContent>
                    <CardFooter>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                            <Plus className="mr-2 h-4 w-4" />
                            )}
                            Create Agent
                        </Button>
                    </CardFooter>
                </Card>
            </form>
        </Form>
      </div>
    </AppLayout>
  );
}
