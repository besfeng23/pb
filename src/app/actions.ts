
'use server';

import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  orderBy,
  increment,
  arrayUnion,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { type CreateCustomAgentInput } from '@/ai/flows/create-custom-agent';
import type { CustomAgent, Memory } from '@/lib/types';
import { type ExtractMemoriesFromConversationOutput } from '@/ai/flows/extract-memories-from-conversations';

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
  
  const threadRef = doc(db, 'threads', threadId);
  const threadDoc = await getDoc(threadRef);
  if (!threadDoc.exists() || threadDoc.data().userId !== userId) {
    throw new Error('Permission denied.');
  }

  const messagesQuery = query(collection(db, 'threads', threadId, 'messages'));
  const messagesSnapshot = await getDocs(messagesQuery);
  const deletePromises: Promise<void>[] = [];
  messagesSnapshot.forEach((doc) => {
    deletePromises.push(deleteDoc(doc.ref));
  });
  
  await Promise.all(deletePromises);
  await deleteDoc(threadRef);

  revalidatePath('/');
  revalidatePath(`/chat/${threadId}`);
  if (threadId === new URL(process.env.NEXT_PUBLIC_URL || '').pathname.split('/').pop()) {
      redirect('/');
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
    
    const agentData: Omit<CustomAgent, 'id'> = {
        userId,
        agentName,
        description,
        systemPrompt: systemPrompt || '',
        behaviorRules: behaviorRules || '',
        domainConstraints: domainConstraints || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1,
        history: [{
            action: 'create',
            userId,
            timestamp: new Date(),
        }]
    };

    const agentsColRef = collection(db, 'users', userId, 'agents');
    const newAgentRef = await addDoc(agentsColRef, agentData);

    revalidatePath('/agents');

    return {
        agentId: newAgentRef.id,
        message: `Agent "${agentName}" created successfully.`,
    };
}

export async function updateCustomAgentAction(agentId: string, data: Partial<Omit<CustomAgent, 'id' | 'userId' | 'createdAt' | 'history'>>, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    const agentRef = doc(db, 'users', userId, 'agents', agentId);
    const agentDoc = await getDoc(agentRef);
    if (!agentDoc.exists() || agentDoc.data().userId !== userId) {
        throw new Error('Permission denied or agent not found.');
    }
    
    await updateDoc(agentRef, {
        ...data,
        version: increment(1),
        updatedAt: serverTimestamp(),
        history: arrayUnion({
            action: 'update',
            userId,
            timestamp: new Date(),
            changes: data
        })
    });

    revalidatePath('/agents');
}

export async function deleteCustomAgentAction(agentId: string, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    const agentRef = doc(db, 'users', userId, 'agents', agentId);
    const agentDoc = await getDoc(agentRef);
    if (!agentDoc.exists() || agentDoc.data().userId !== userId) {
        throw new Error('Permission denied or agent not found.');
    }

    await deleteDoc(agentRef);
    revalidatePath('/agents');
}

export async function deleteMemoryAction(memoryId: string, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    const memoryRef = doc(db, 'users', userId, 'memories', memoryId);
    const memoryDoc = await getDoc(memoryRef);
    if (!memoryDoc.exists() || memoryDoc.data().userId !== userId) {
        throw new Error('Permission denied or memory not found.');
    }

    await deleteDoc(memoryRef);
    revalidatePath('/memory');
}

export async function connectDataSource(
  userId: string,
  connectorId: string,
  metadata?: Record<string, any>
) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }

  const connectorRef = doc(db, 'users', userId, 'connectors', connectorId);
  const existingDoc = await getDoc(connectorRef);

  const dataToSet: any = {
    userId,
    status: 'connected',
    updatedAt: serverTimestamp(),
  };

  if (metadata) {
    dataToSet.metadata = metadata;
  }

  if (!existingDoc.exists()) {
    dataToSet.createdAt = serverTimestamp();
  }

  await setDoc(connectorRef, dataToSet, { merge: true });
  revalidatePath('/connectors');
}

export async function disconnectDataSource(userId: string, connectorId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }

  const connectorRef = doc(db, 'users', userId, 'connectors', connectorId);
  
  if (!(await getDoc(connectorRef)).exists()) {
    return;
  }

  await updateDoc(connectorRef, {
    status: 'disconnected',
    updatedAt: serverTimestamp(),
  });

  revalidatePath('/connectors');
}


export async function saveMemoriesAction(
    memories: ExtractMemoriesFromConversationOutput['memories'],
    userId: string
) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    if (!memories || memories.length === 0) {
        return { message: 'No memories to save.' };
    }

    const now = new Date();
    const memoriesCollectionRef = collection(db, 'users', userId, 'memories');

    const promises = memories.map(memory => {
        const memoryData: Omit<Memory, 'id'> = {
            userId,
            type: memory.type as Memory['type'],
            content: memory.content,
            relevance: memory.relevance,
            confidence: memory.confidence,
            sourceMessageId: memory.sourceMessage || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            version: 1,
            history: [{
                action: 'create',
                userId,
                timestamp: now,
            }]
        };
        return addDoc(memoriesCollectionRef, memoryData);
    });

    await Promise.all(promises);
    revalidatePath('/memory');
    
    return { success: true, count: memories.length };
}
