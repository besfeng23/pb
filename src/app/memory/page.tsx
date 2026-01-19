
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, query, where, orderBy, onSnapshot, Timestamp } from 'firebase/firestore';
import { AppLayout } from '@/components/dashboard/app-layout';
import { useUser, useFirestore } from '@/firebase';
import { Loader2, BrainCircuit, Clock, Tag, FileText } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Memory } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';

export default function MemoryPage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const db = useFirestore();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userLoading && !user) {
      router.replace('/login');
    }
  }, [user, userLoading, router]);

  useEffect(() => {
    if (!user || !db) return;

    setLoading(true);
    const q = query(
      collection(db, 'users', user.uid, 'memories'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedMemories: Memory[] = [];
      snapshot.forEach((doc) => {
        fetchedMemories.push({ id: doc.id, ...doc.data() } as Memory);
      });
      setMemories(fetchedMemories);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching memories:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, db]);

  if (userLoading || loading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  const formatTimestamp = (timestamp: Timestamp | Date) => {
    if (!timestamp) return 'N/A';
    const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
    return formatDistanceToNow(date, { addSuffix: true });
  };


  return (
    <AppLayout>
      <div className="flex-1 space-y-8 p-4 md:p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="font-headline text-3xl font-bold tracking-tight flex items-center gap-2">
              <BrainCircuit className="h-8 w-8" />
              Memory Inspector
            </h1>
            <p className="text-muted-foreground">
              Review and manage the memories your agent has learned.
            </p>
          </div>
        </div>

        {memories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/20 py-24 text-center">
            <h3 className="text-xl font-semibold tracking-tight">No memories yet</h3>
            <p className="mt-2 text-muted-foreground">
              Start a conversation with an agent, and memories will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {memories.map((memory) => (
              <Card key={memory.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="capitalize">{memory.type}</span>
                    <Badge variant="secondary">Relevance: {memory.relevance}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-grow space-y-4">
                  <p className="text-muted-foreground">{memory.content}</p>
                  {memory.sourceMessage && (
                    <div className="text-xs text-muted-foreground/80 p-2 border rounded-md">
                        <p className="font-medium flex items-center gap-2"><FileText className="h-3 w-3" />Source</p>
                        <p className="italic">"{memory.sourceMessage}"</p>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>Created {formatTimestamp(memory.createdAt)}</span>
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
