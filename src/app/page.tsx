
'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/dashboard/app-layout';
import { useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Loader2, PlusCircle, Bot, BrainCircuit, Search, History } from 'lucide-react';
import { createThread } from '@/app/actions';

export default function DashboardPage() {
  const { user, loading } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const handleCreateThread = async (agent: 'builder' | 'universe') => {
    if (user) {
      await createThread(agent, user.uid);
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-1 items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-4xl space-y-8">
          <div className="text-center">
            <h1 className="font-headline text-4xl font-bold tracking-tight">Welcome to Pandora's Box</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Your personal AI companion for building and exploring. Let's get you started.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PlusCircle className="h-6 w-6" />
                Create your first thread
              </CardTitle>
              <CardDescription>
                Choose an agent to start a new conversation. Each agent has a unique purpose.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <div className="flex flex-col space-y-3 rounded-lg border p-6">
                <h3 className="font-semibold">Builder Agent</h3>
                <p className="flex-grow text-sm text-muted-foreground">
                  The Builder agent helps you create and refine ideas. It's your collaborative partner for brainstorming, writing, and problem-solving.
                </p>
                <Button onClick={() => handleCreateThread('builder')} className="mt-auto">
                  <Bot className="mr-2 h-4 w-4" /> Start with Builder
                </Button>
              </div>
              <div className="flex flex-col space-y-3 rounded-lg border p-6">
                <h3 className="font-semibold">Universe Agent</h3>
                <p className="flex-grow text-sm text-muted-foreground">
                  The Universe agent has access to a broad range of knowledge. Use it to learn new things, explore topics, and get answers to your questions.
                </p>
                <Button onClick={() => handleCreateThread('universe')} className="mt-auto">
                  <BrainCircuit className="mr-2 h-4 w-4" /> Start with Universe
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  How Memory Works
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  As you chat, your agent will automatically learn and remember key facts, preferences, and commitments to provide more personalized responses over time.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5" />
                  Inspect & Search
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  You have full control to review, edit, and search through your agent's memories. This ensures transparency and allows you to guide its learning.
                </p>
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/memory">Go to Memory Inspector</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
