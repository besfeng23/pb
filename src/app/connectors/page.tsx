'use client';

import { useState } from 'react';
import { AppLayout } from '@/components/dashboard/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Book, Building, Database, Globe } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const initialConnectors = [
  {
    name: 'Google Drive',
    description: 'Connect your Google Drive files and documents.',
    icon: Book,
    status: 'connected',
  },
  {
    name: 'Notion',
    description: 'Sync your Notion workspaces, pages, and databases.',
    icon: Building,
    status: 'available',
  },
  {
    name: 'Public Website',
    description: 'Index content from any publicly accessible website.',
    icon: Globe,
    status: 'coming_soon',
  },
  {
    name: 'Database',
    description: 'Connect to your SQL or NoSQL databases.',
    icon: Database,
    status: 'coming_soon',
  },
];

export default function ConnectorsPage() {
  const [connectors, setConnectors] = useState(initialConnectors);
  const { toast } = useToast();

  const handleConnect = (name: string) => {
    setConnectors((prev) => prev.map((c) => (c.name === name ? { ...c, status: 'connected' } : c)));
    toast({
      title: 'Connector Enabled',
      description: `${name} has been successfully connected.`,
    });
  };

  const handleDisconnect = (name: string) => {
    setConnectors((prev) => prev.map((c) => (c.name === name ? { ...c, status: 'available' } : c)));
    toast({
      title: 'Connector Disconnected',
      description: `${name} has been disconnected.`,
    });
  };

  const getStatusButton = (status: string, name: string) => {
    switch (status) {
      case 'connected':
        return (
          <Button variant="outline" onClick={() => handleDisconnect(name)} className="w-full">
            Disconnect
          </Button>
        );
      case 'available':
        return (
          <Button onClick={() => handleConnect(name)} className="w-full">
            Connect
          </Button>
        );
      case 'coming_soon':
      default:
        return (
          <Button variant="outline" disabled className="w-full">
            Coming Soon
          </Button>
        );
    }
  };

  return (
    <AppLayout>
      <div className="flex-1 space-y-8 p-4 md:p-8">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="font-headline text-3xl font-bold tracking-tight">Data Connectors</h1>
            <p className="text-muted-foreground">
              Connect your external data sources to give your agents more context.
            </p>
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {connectors.map((connector) => (
            <Card key={connector.name} className="flex flex-col">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <connector.icon className="h-8 w-8 text-muted-foreground" />
                    <CardTitle>{connector.name}</CardTitle>
                  </div>
                  {connector.status === 'connected' && <Badge>Connected</Badge>}
                </div>
                <CardDescription className="pt-2">{connector.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-grow" />
              <CardFooter>{getStatusButton(connector.status, connector.name)}</CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
