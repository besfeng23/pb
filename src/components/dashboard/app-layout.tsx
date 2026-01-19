
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { useFirestore, useUser, useAuthActions } from '@/firebase';
import type { Thread } from '@/lib/types';
import {
  Sidebar,
  SidebarProvider,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarGroup,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  LogOut,
  PlusCircle,
  Settings,
  User,
  MessageSquare,
  Loader2,
  Plug,
  BrainCircuit,
} from 'lucide-react';
import { PandoraBoxIcon } from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createThread } from '@/app/actions';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';

export function AppLayout({ children, threadId }: { children: React.ReactNode; threadId?: string }) {
  const { user } = useUser();
  const { logout } = useAuthActions();
  const db = useFirestore();
  const pathname = usePathname();
  const router = useRouter();
  const [agent, setAgent] = useState<'builder' | 'universe'>('builder');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      setThreads([]);
      return;
    };
    if (!db) return;
    setIsLoading(true);
    const q = query(
      collection(db, 'threads'),
      where('userId', '==', user.uid),
      where('agent', '==', agent),
      orderBy('updatedAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedThreads: Thread[] = [];
      snapshot.forEach((doc) => {
        fetchedThreads.push({ id: doc.id, ...doc.data() } as Thread);
      });
      setThreads(fetchedThreads);
      setIsLoading(false);
    }, (error) => {
      console.error("AppLayout snapshot listener error:", error);
      toast({
        variant: 'destructive',
        title: 'Error loading threads',
        description: 'Could not load threads due to a permissions issue.',
      });
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [user, agent, toast, db]);

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <PandoraBoxIcon className="h-8 w-8 text-primary" />
            <span className="text-lg font-headline font-semibold text-foreground">
              Pandora's Box
            </span>
          </div>
        </SidebarHeader>

        <SidebarContent className="p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <Link href="/memory" className="w-full">
                <SidebarMenuButton isActive={pathname.startsWith('/memory')} className="w-full justify-start">
                  <BrainCircuit />
                  <span>Memory</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <Link href="/connectors" className="w-full">
                <SidebarMenuButton isActive={pathname.startsWith('/connectors')} className="w-full justify-start">
                  <Plug />
                  <span>Data Connectors</span>
                </SidebarMenuButton>
              </Link>
            </SidebarMenuItem>
          </SidebarMenu>

          <SidebarSeparator className="my-2" />

          <Tabs value={agent} onValueChange={(value) => setAgent(value as 'builder' | 'universe')} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="builder">Builder</TabsTrigger>
              <TabsTrigger value="universe">Universe</TabsTrigger>
            </TabsList>
          </Tabs>
          
          <Button variant="outline" className="mt-4 w-full" onClick={() => user && createThread(agent, user.uid)}>
            <PlusCircle className="mr-2 h-4 w-4" /> New Thread
          </Button>

          <SidebarGroup className="mt-4 p-0">
            {isLoading ? (
               <div className="flex justify-center p-4">
                 <Loader2 className="h-5 w-5 animate-spin" />
               </div>
            ) : (
            <SidebarMenu>
              {threads.map((thread) => (
                <SidebarMenuItem key={thread.id}>
                  <Link href={`/chat/${thread.id}`} className="w-full">
                    <SidebarMenuButton isActive={threadId === thread.id} className="w-full justify-start">
                      <MessageSquare />
                      <span>{thread.name}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
            )}
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="w-full justify-start gap-2 p-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback>
                    <User />
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col items-start">
                    <span className="text-sm font-medium text-foreground">
                        {user?.email || 'User'}
                    </span>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => router.push('/settings')}>
                <Settings className="mr-2 h-4 w-4" />
                <span>Settings</span>
              </DropdownMenuItem>
              <div className="flex items-center justify-between px-2 py-1.5">
                <Label>Theme</Label>
                <ThemeToggle />
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <div className="md:hidden p-2 border-b flex items-center">
            <SidebarTrigger />
            <span className="font-semibold mx-auto">Pandora's Box</span>
        </div>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}
