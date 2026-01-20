
'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, query, orderBy, onSnapshot, doc } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import type { Message as MessageType, Thread } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form';
import { sendMessage, regenerateResponse } from '@/app/actions';
import { Loader2, Send, Square, Bot, BrainCircuit } from 'lucide-react';
import { Message } from './message';
import { useToast } from '@/hooks/use-toast';
import { AnimatePresence, motion } from 'framer-motion';
import { PandoraBoxIcon } from '@/components/icons';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';

const formSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty.'),
});

export function ChatPanel({ threadId }: { threadId: string }) {
  const [messages, setMessages] = useState<MessageType[]>([]);
  const [thread, setThread] = useState<Thread | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { user } = useUser();
  const db = useFirestore();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { content: '' },
  });

  useEffect(() => {
    if (!user || !db) {
      setIsLoading(false);
      setThread(null);
      setMessages([]);
      return;
    }

    setIsLoading(true);

    const threadDocRef = doc(db, 'threads', threadId);
    
    const unsubThread = onSnapshot(threadDocRef, (threadDoc) => {
      if (threadDoc.exists() && threadDoc.data().userId === user.uid) {
        setThread({ id: threadDoc.id, ...threadDoc.data() } as Thread);
      } else {
        setThread(null);
        setMessages([]);
        if (threadDoc.exists()) {
          toast({
              variant: 'destructive',
              title: 'Access Denied',
              description: "You don't have permission to view this thread.",
          });
        }
      }
    }, (error) => {
        const permissionError = new FirestorePermissionError({
            path: threadDocRef.path,
            operation: 'get'
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);
    });

    const q = query(collection(db, 'threads', threadId, 'messages'), orderBy('createdAt'));
    const unsubMessages = onSnapshot(q, 
      (querySnapshot) => {
        const msgs: MessageType[] = [];
        querySnapshot.forEach((doc) => {
          msgs.push({ id: doc.id, ...doc.data() } as MessageType);
        });
        setMessages(msgs);
        setIsLoading(false);
      },
      (error) => {
        const permissionError = new FirestorePermissionError({
            path: `threads/${threadId}/messages`,
            operation: 'list'
        } satisfies SecurityRuleContext);
        errorEmitter.emit('permission-error', permissionError);
        setIsLoading(false);
      }
    );

    return () => {
      unsubThread();
      unsubMessages();
    }
  }, [threadId, user, toast, db]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const onSubmit = async (values: z.infer<typeof formSchema>>) => {
    if (!user) {
      toast({
        variant: 'destructive',
        title: 'Authentication Error',
        description: 'You must be logged in to send a message.',
      });
      return;
    }
    setIsSending(true);
    try {
      await sendMessage(threadId, values.content, user.uid);
      form.reset();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to send message. Please try again.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleRegenerate = async () => {
    if (!user || isRegenerating || isSending) return;

    setIsRegenerating(true);
    try {
      await regenerateResponse(threadId, user.uid);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error Regenerating',
        description: error.message || 'Could not regenerate response.',
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;

  return (
    <div className="flex h-full flex-1 flex-col">
      <header className="border-b bg-card p-4">
        <h2 className="font-headline text-lg font-semibold">{thread?.name || 'Chat'}</h2>
      </header>
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {thread ? (
              <>
                <div className="mb-4 rounded-full border bg-background p-4 shadow-sm">
                  {thread.agent === 'builder' ? <Bot className="h-10 w-10 text-primary" /> : <BrainCircuit className="h-10 w-10 text-primary" />}
                </div>
                <h3 className="text-xl font-semibold">
                  {thread.name}
                </h3>
                <p className="mt-2 text-muted-foreground">
                  This is the beginning of your conversation with the {thread.agent} agent.
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a message to get started.
                </p>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-4 rounded-full border bg-background p-4 shadow-sm">
                      <PandoraBoxIcon className="h-10 w-10 text-primary" />
                  </div>
                  <h3 className="text-xl font-semibold">
                      Welcome to Pandora's Box
                  </h3>
                  <p className="mt-2 max-w-md text-muted-foreground">
                      Select a conversation from the sidebar, or create a new thread with the Builder or Universe agent to get started.
                  </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6" role="log" aria-live="polite">
            <AnimatePresence>
              {messages.map((message, index) => (
                <motion.div
                  key={message.id || index}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <Message
                    message={message}
                    isLastAssistantMessage={message.id === lastMessage?.id && lastMessage?.role === 'assistant'}
                    onRegenerate={handleRegenerate}
                    isRegenerating={isRegenerating}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>
      <div className="border-t bg-card p-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-start gap-4">
            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormControl>
                    <Textarea
                      placeholder={isSending ? "Assistant is thinking..." : "Type your message here..."}
                      className="resize-none"
                      rows={1}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !isSending) {
                          e.preventDefault();
                          form.handleSubmit(onSubmit)();
                        }
                      }}
                      {...field}
                      disabled={!thread || isSending || isRegenerating}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            {isSending ? (
              <Button variant="outline" size="icon" disabled>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="sr-only">Generating...</span>
              </Button>
            ) : (
              <Button type="submit" size="icon" disabled={!thread || isRegenerating}>
                <Send className="h-4 w-4" />
                <span className="sr-only">Send</span>
              </Button>
            )}
          </form>
        </Form>
        {isSending && (
          <div className="mt-2 flex justify-center">
              <Button variant="destructive" size="sm" onClick={() => setIsSending(false)}>
                  <Square className="mr-2 h-3 w-3" /> Stop generating
                  <span className="sr-only">Stop generating</span>
              </Button>
          </div>
        )}
      </div>
    </div>
  );
}
