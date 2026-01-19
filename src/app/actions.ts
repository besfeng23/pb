
'use server';

import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  orderBy,
  increment,
  arrayUnion,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { provideToolReasoningTransparency } from '@/ai/flows/provide-tool-reasoning-transparency';
import { extractMemoriesFromConversation } from '@/ai/flows/extract-memories-from-conversations';
import { type CreateCustomAgentInput } from '@/ai/flows/create-custom-agent';
import type { Thread, Memory } from '@/lib/types';

const { db } = initializeFirebase();

export async function createThread(agent: 'builder' | 'universe', userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }

  const now = new Date();
  const threadData = {
    userId,
    agent,
    name: 'New Thread',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    version: 1,
    history: [{
      action: 'create',
      userId,
      timestamp: now,
    }]
  };

  const newThreadRef = await addDoc(collection(db, 'threads'), threadData);
  
  revalidatePath('/');
  redirect(`/chat/${newThreadRef.id}`);
}

export async function renameThread(threadId: string, newName: string, userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  const threadRef = doc(db, 'threads', threadId);
  const now = new Date();
  
  await updateDoc(threadRef, { 
    name: newName,
    version: increment(1),
    updatedAt: serverTimestamp(),
    history: arrayUnion({
      action: 'rename',
      userId,
      timestamp: now,
      changes: { name: newName }
    })
  });
  
  revalidatePath('/');
  revalidatePath(`/chat/${threadId}`);
}

export async function deleteThread(threadId: string, userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  
  const messagesQuery = query(collection(db, 'threads', threadId, 'messages'));
  const messagesSnapshot = await getDocs(messagesQuery);
  const deletePromises: Promise<void>[] = [];
  messagesSnapshot.forEach((doc) => {
    deletePromises.push(deleteDoc(doc.ref));
  });
  
  await Promise.all(deletePromises);
  await deleteDoc(doc(db, 'threads', threadId));

  revalidatePath('/');
  redirect('/');
}

export async function sendMessage(threadId: string, content: string, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    const messagesRef = collection(db, 'threads', threadId, 'messages');

    // 1. Add user message
    await addDoc(messagesRef, {
        userId,
        role: 'user',
        content,
        createdAt: serverTimestamp(),
    });

    // 2. Update thread timestamp
    await updateDoc(doc(db, 'threads', threadId), {
        updatedAt: serverTimestamp(),
    });

    // 3. Revalidate chat to show user message immediately
    revalidatePath(`/chat/${threadId}`);
    
    // 4. Call AI for response
    let aiResponseContent: string | undefined;
    try {
        const aiResponse = await provideToolReasoningTransparency({ query: content });
        aiResponseContent = aiResponse.response;

        await addDoc(messagesRef, {
            userId, // Associate AI message with user too
            role: 'assistant',
            content: aiResponseContent || 'Sorry, I could not generate a response.',
            createdAt: serverTimestamp(),
            toolUsages: aiResponse.toolUsages || [],
        });
    } catch (error) {
        console.error("AI Error:", error);
        await addDoc(messagesRef, {
            userId,
            role: 'assistant',
            content: 'An error occurred while processing your request. Please try again.',
            createdAt: serverTimestamp(),
            isError: true,
        });
    }
    
    // 5. Revalidate chat to show AI message
    revalidatePath(`/chat/${threadId}`);

    // 6. Extract and save memories in the background if AI response was successful
    if (aiResponseContent) {
        const conversationText = `User: ${content}\nAssistant: ${aiResponseContent}`;
        try {
            const { memories } = await extractMemoriesFromConversation({ conversationText });
            
            if (memories && memories.length > 0) {
                const memoriesColRef = collection(db, 'users', userId, 'memories');
                const memoryPromises = memories.map((memory) => {
                    const memoryData = {
                        ...memory,
                        userId,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        version: 1,
                        history: [{
                            action: 'create',
                            userId,
                            timestamp: new Date(),
                        }]
                    };
                    return addDoc(memoriesColRef, memoryData);
                });
                await Promise.all(memoryPromises);
                
                // 7. Revalidate memory page so new memories appear
                revalidatePath('/memory');
            }
        } catch (error) {
            console.error("Memory Extraction Error:", error);
            // This is a background task, so we don't want to fail the whole request.
        }
    }
}

export async function createCustomAgentAction(input: CreateCustomAgentInput, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }

    const { agentName, description, systemPrompt, behaviorRules, domainConstraints } = input;

    if (!agentName || !description) {
        throw new Error('Agent name and description are required.');
    }
    
    const agentData = {
        userId,
        agentName,
        description,
        systemPrompt: systemPrompt || '',
        behaviorRules: behaviorRules || '',
        domainConstraints: domainConstraints || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1
    };

    const agentsColRef = collection(db, 'users', userId, 'agents');
    const newAgentRef = await addDoc(agentsColRef, agentData);

    revalidatePath('/agents');

    return {
        agentId: newAgentRef.id,
        message: `Agent "${agentName}" created successfully.`,
    };
}
