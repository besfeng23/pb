'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { collection, query, orderBy, onSnapshot, Timestamp } from 'firebase/firestore';
import { AppLayout } from '@/components/dashboard/app-layout';
import { useUser, useFirestore } from '@/firebase';
import {
  Loader2,
  BrainCircuit,
  Clock,
  FileText,
  Filter,
  Lightbulb,
  Heart,
  CheckCircle,
  User as UserIcon,
  MapPin,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Memory } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

const memoryTypes: Memory['type'][] = ['fact', 'preference', 'commitment', 'person', 'place'];

const getMemoryIcon = (type: Memory['type']) => {
  const iconProps = { className: 'h-5 w-5' };
  switch (type) {
    case 'fact':
      return <Lightbulb {...iconProps} />;
    case 'preference':
      return <Heart {...iconProps} />;
    case 'commitment':
      return <CheckCircle {...iconProps} />;
    case 'person':
      return <UserIcon {...iconProps} />;
    case 'place':
      return <MapPin {...iconProps} />;
    default:
      return <BrainCircuit {...iconProps} />;
  }
};

export default function MemoryPage() {
  const { user, loading: userLoading } = useUser();
  const router = useRouter();
  const db = useFirestore();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<Memory['type'] | 'all'>('all');

  useEffect(() => {
    if (!userLoading && !user) {
      router.replace('/login');
    }
  }, [user, userLoading, router]);

  useEffect(() => {
    if (!user || !db) return;

    setLoading(true);
    const q = query(collection(db, 'users', user.uid, 'memories'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetchedMemories: Memory[] = [];
        snapshot.forEach((doc) => {
          fetchedMemories.push({ id: doc.id, ...doc.data() } as Memory);
        });
        setMemories(fetchedMemories);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching memories:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, db]);

  const filteredMemories = useMemo(() => {
    if (activeFilter === 'all') {
      return memories;
    }
    return memories.filter((memory) => memory.type === activeFilter);
  }, [memories, activeFilter]);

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
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <h1 className="font-headline text-3xl font-bold tracking-tight flex items-center gap-2">
              <BrainCircuit className="h-8 w-8" />
              Memory Inspector
            </h1>
            <p className="text-muted-foreground">
              Review, filter, and manage the memories your agent has learned.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-4 border-b">
          <span className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filter by type:
          </span>
          <Button
            variant={activeFilter === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setActiveFilter('all')}
          >
            All
          </Button>
          {memoryTypes.map((type) => (
            <Button
              key={type}
              variant={activeFilter === type ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setActiveFilter(type)}
              className="capitalize"
            >
              {type}
            </Button>
          ))}
        </div>

        {memories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/20 py-24 text-center">
            <h3 className="text-xl font-semibold tracking-tight">No memories yet</h3>
            <p className="mt-2 text-muted-foreground">
              Start a conversation with an agent, and memories will appear here.
            </p>
          </div>
        ) : filteredMemories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/20 py-24 text-center">
            <h3 className="text-xl font-semibold tracking-tight">No memories match your filter</h3>
            <p className="mt-2 text-muted-foreground">
              Try selecting a different memory type or clearing the filter.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredMemories.map((memory) => (
              <Card
                key={memory.id}
                className="flex flex-col hover:shadow-lg transition-shadow"
              >
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {getMemoryIcon(memory.type)}
                      <span className="capitalize text-lg font-semibold">{memory.type}</span>
                    </div>
                    <Badge variant="outline">Relevance: {memory.relevance}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-grow space-y-4">
                  <p className="text-muted-foreground">{memory.content}</p>
                  {memory.sourceMessage && (
                    <div className="text-xs text-muted-foreground/80 p-2 border rounded-md bg-accent/50">
                      <p className="font-medium flex items-center gap-2">
                        <FileText className="h-3 w-3" />
                        Source
                      </p>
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
