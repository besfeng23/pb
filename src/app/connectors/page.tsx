'use client';

import { useState } from 'react';
import { AppLayout } from '@/components/dashboard/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Building2, Globe, Database } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Connector {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  status: 'connected' | 'available' | 'coming_soon';
  type: 'oauth' | 'url' | 'config';
}

const initialConnectors: Connector[] = [
  {
    id: 'google-drive',
    name: 'Google Drive',
    description: 'Connect your Google Drive to index documents and files.',
    icon: BookOpen,
    status: 'available',
    type: 'oauth',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Sync your Notion workspace for seamless knowledge access.',
    icon: Building2,
    status: 'available',
    type: 'oauth',
  },
  {
    id: 'public-website',
    name: 'Public Website',
    description: 'Index any public website to enhance your knowledge base.',
    icon: Globe,
    status: 'available',
    type: 'url',
  },
  {
    id: 'database',
    name: 'Database',
    description: 'Connect to your database for structured data access.',
    icon: Database,
    status: 'coming_soon',
    type: 'config',
  },
];

export default function ConnectorsPage() {
  const [connectors, setConnectors] = useState<Connector[]>(initialConnectors);
  const [urlDialogOpen, setUrlDialogOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const { toast } = useToast();

  const handleConnectorClick = (connector: Connector) => {
    if (connector.status === 'coming_soon') {
      toast({
        title: 'Coming Soon',
        description: `${connector.name} integration is coming soon!`,
      });
      return;
    }

    if (connector.status === 'connected') {
      toast({
        title: 'Already Connected',
        description: `${connector.name} is already connected.`,
      });
      return;
    }

    switch (connector.type) {
      case 'oauth':
        console.log(`OAuth Flow Initiated for: ${connector.name}`);
        toast({
          title: 'OAuth Flow Initiated (Mock)',
          description: `Connecting to ${connector.name}...`,
        });
        // Simulate successful connection after 1.5s
        setTimeout(() => {
          setConnectors(prev =>
            prev.map(c =>
              c.id === connector.id ? { ...c, status: 'connected' as const } : c
            )
          );
          toast({
            title: 'Connected!',
            description: `Successfully connected to ${connector.name}.`,
          });
        }, 1500);
        break;

      case 'url':
        setUrlDialogOpen(true);
        break;

      case 'config':
        toast({
          title: 'Configuration Required',
          description: 'Database configuration is not yet available.',
        });
        break;
    }
  };

  const handleUrlSubmit = () => {
    if (!urlInput.trim()) {
      toast({
        title: 'URL Required',
        description: 'Please enter a valid URL to index.',
        variant: 'destructive',
      });
      return;
    }

    console.log('Ingesting URL:', urlInput);
    toast({
      title: 'Indexing website...',
      description: `Started indexing: ${urlInput}`,
    });

    // Simulate successful connection
    setTimeout(() => {
      setConnectors(prev =>
        prev.map(c =>
          c.id === 'public-website' ? { ...c, status: 'connected' as const } : c
        )
      );
      toast({
        title: 'Website Indexed!',
        description: 'The website has been successfully indexed.',
      });
    }, 2000);

    setUrlDialogOpen(false);
    setUrlInput('');
  };

  const getStatusBadge = (status: Connector['status']) => {
    switch (status) {
      case 'connected':
        return (
          <Badge variant="default" className="bg-green-500/20 text-green-400 border-green-500/30">
            <span className="w-2 h-2 rounded-full bg-green-400 mr-1.5 animate-pulse" />
            Connected
          </Badge>
        );
      case 'available':
        return (
          <Badge variant="outline" className="text-muted-foreground">
            Available
          </Badge>
        );
      case 'coming_soon':
      default:
        return (
          <Badge variant="secondary" className="text-muted-foreground">
            Coming Soon
          </Badge>
        );
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-col gap-6 p-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Data Connectors</h1>
          <p className="text-muted-foreground">
            Connect your data sources to enhance your AI's knowledge base.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {connectors.map((connector) => {
            const Icon = connector.icon;
            return (
              <Card
                key={connector.id}
                className={`cursor-pointer transition-all hover:border-primary/50 ${
                  connector.status === 'coming_soon' ? 'opacity-60' : ''
                } ${connector.status === 'connected' ? 'border-green-500/30' : ''}`}
                onClick={() => handleConnectorClick(connector)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    {getStatusBadge(connector.status)}
                  </div>
                  <CardTitle className="text-lg mt-3">{connector.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{connector.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <Dialog open={urlDialogOpen} onOpenChange={setUrlDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter URL to Index</DialogTitle>
            <DialogDescription>
              Provide a public website URL to index its content for your AI.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="url">Website URL</Label>
              <Input
                id="url"
                placeholder="https://example.com"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleUrlSubmit();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUrlDialogOpen(false)}>Cancel</Button>
            <Button type="submit" onClick={handleUrlSubmit}>Index URL</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
