import type { Message as MessageType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { User, Bot, Cog } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function Message({ message }: { message: MessageType }) {
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex items-start gap-4', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <Avatar className="h-8 w-8">
          <AvatarFallback>
            <Bot className="h-5 w-5" />
          </AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          'max-w-2xl w-full rounded-lg px-4 py-3',
          isUser
            ? 'rounded-br-none bg-primary text-primary-foreground'
            : 'rounded-bl-none bg-card'
        )}
      >
        <p className="text-base whitespace-pre-wrap">{message.content}</p>
        {message.isError && (
            <p className="mt-2 text-xs text-destructive-foreground/80">Could not generate response.</p>
        )}
        {message.toolUsages && message.toolUsages.length > 0 && (
          <div className="mt-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1" className="border-b-0">
                <AccordionTrigger className="text-xs hover:no-underline p-2 rounded-md hover:bg-white/10">
                  <div className="flex items-center gap-2">
                    <Cog className="h-4 w-4" />
                    <span>View Agent Reasoning</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 p-2 bg-background/50 rounded-md mt-1">
                    {message.toolUsages.map((tool, index) => (
                      <div key={index} className="text-xs">
                        <p className="font-semibold text-foreground">{tool.toolName}</p>
                        <div className="mt-1 space-y-2">
                          <div>
                            <p className="font-medium text-muted-foreground">Input:</p>
                            <pre className="mt-1 p-2 bg-muted rounded-md text-muted-foreground text-xs overflow-x-auto">
                              {JSON.stringify(tool.input, null, 2)}
                            </pre>
                          </div>
                          <div>
                            <p className="font-medium text-muted-foreground">Output:</p>
                           <pre className="mt-1 p-2 bg-muted rounded-md text-muted-foreground text-xs overflow-x-auto">
                             {JSON.stringify(tool.output, null, 2)}
                           </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        )}
      </div>
      {isUser && (
        <Avatar className="h-8 w-8">
          <AvatarFallback>
            <User className="h-5 w-5" />
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}
