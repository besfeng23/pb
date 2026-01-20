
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
  limit,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { initializeFirebase } from '@/firebase';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { provideToolReasoningTransparency } from '@/ai/flows/provide-tool-reasoning-transparency';
import { extractMemoriesFromConversation } from '@/ai/flows/extract-memories-from-conversations';
import { type CreateCustomAgentInput } from '@/ai/flows/create-custom-agent';
import type { Thread, Memory, CustomAgent, ToolUsage } from '@/lib/types';
import { webRetrievalWithCitations } from '@/ai/flows/implement-web-retrieval-with-citations';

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

export async function sendMessage(threadId: string, content: string, userId: string) {
    if (!userId) {
        throw new Error('User is not authenticated.');
    }
    const messagesRef = collection(db, 'threads', threadId, 'messages');
    const now = new Date();

    // 1. Add user message
    await addDoc(messagesRef, {
        userId,
        role: 'user',
        content,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1,
        history: [{
            action: 'create',
            userId,
            timestamp: now,
        }]
    });

    const threadRef = doc(db, 'threads', threadId);
    // 2. Update thread timestamp
    await updateDoc(threadRef, {
        updatedAt: serverTimestamp(),
    });

    // 3. Revalidate chat to show user message immediately
    revalidatePath(`/chat/${threadId}`);
    
    // 4. Call AI for response
    const threadDoc = await getDoc(threadRef);
    if (!threadDoc.exists() || threadDoc.data().userId !== userId) {
        throw new Error('Thread not found or permission denied.');
    }
    const thread = threadDoc.data() as Omit<Thread, 'id'>;

    let aiResponseContent: string | undefined;
    let toolUsages: ToolUsage[] = [];
    let isError = false;

    try {
        if (thread.agent === 'universe') {
            const response = await webRetrievalWithCitations({ query: content });
            aiResponseContent = response.answer;
            if (response.citations && response.citations.length > 0) {
                toolUsages.push({
                    toolName: 'web_retrieval',
                    input: { query: content },
                    output: response.citations,
                });
            }
        } else { // builder agent
            const aiResponse = await provideToolReasoningTransparency({ query: content });
            aiResponseContent = aiResponse.response;
            toolUsages = aiResponse.toolUsages || [];
        }
    } catch (error) {
        console.error("AI Error:", error);
        aiResponseContent = 'An error occurred while processing your request. Please try again.';
        isError = true;
    }

    await addDoc(messagesRef, {
        userId,
        role: 'assistant',
        content: aiResponseContent || 'Sorry, I could not generate a response.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        toolUsages,
        isError,
        version: 1,
        history: [{
            action: 'create',
            userId,
            timestamp: new Date(),
        }]
    });
    
    // 5. Revalidate chat to show AI message
    revalidatePath(`/chat/${threadId}`);

    // 6. Extract and save memories in the background if AI response was successful
    if (aiResponseContent && !isError) {
        const conversationText = `User: ${content}\nAssistant: ${aiResponseContent}`;
        try {
            const { memories } = await extractMemoriesFromConversation({ conversationText });
            
            if (memories && memories.length > 0) {
                const memoriesColRef = collection(db, 'users', userId, 'memories');
                const memoryPromises = memories.map((memory) => {
                    const { sourceMessage, ...restOfMemory } = memory;
                    const memoryData: Omit<Memory, 'id'> = {
                        ...restOfMemory,
                        sourceMessageId: sourceMessage,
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

export async function regenerateResponse(threadId: string, userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }

  const threadRef = doc(db, 'threads', threadId);
  const messagesRef = collection(db, 'threads', threadId, 'messages');
  // Get the last messages to find the user's prompt
  const q = query(messagesRef, orderBy('createdAt', 'desc'), limit(2));
  const snapshot = await getDocs(q);

  if (snapshot.docs.length === 0) {
    throw new Error('No messages in this thread to regenerate from.');
  }

  const lastMessageDoc = snapshot.docs[0];
  const lastMessage = lastMessageDoc.data();
  
  let userPrompt: string | undefined;

  // Case 1: The most recent message is from the assistant (either a success or an error).
  // We need to find the user message that came before it.
  if (lastMessage.role === 'assistant') {
    if (snapshot.docs.length < 2) {
      throw new Error('Cannot regenerate without a preceding user message.');
    }
    const userMessageDoc = snapshot.docs[1];
    const userMessage = userMessageDoc.data();

    if (userMessage.role !== 'user') {
      throw new Error('Could not find a user prompt to regenerate from.');
    }
    
    userPrompt = userMessage.content;
    // Delete the last assistant message (success or error) to replace it.
    await deleteDoc(lastMessageDoc.ref);
  } 
  // Case 2: The most recent message is from the user. This can happen if the
  // assistant failed to generate a response in the first place.
  else if (lastMessage.role === 'user') {
    userPrompt = lastMessage.content;
    // No message to delete in this case.
  }

  if (!userPrompt) {
    // This should ideally not be reached if the logic above is correct.
    throw new Error('Could not determine a user prompt to regenerate from.');
  }
  
  // Revalidate to show the deletion immediately (if any)
  revalidatePath(`/chat/${threadId}`);

    const threadDoc = await getDoc(threadRef);
    if (!threadDoc.exists() || threadDoc.data().userId !== userId) {
        throw new Error('Thread not found or permission denied.');
    }
    const thread = threadDoc.data() as Omit<Thread, 'id'>;

    let aiResponseContent: string | undefined;
    let toolUsages: ToolUsage[] = [];
    let isError = false;

    try {
        if (thread.agent === 'universe') {
            const response = await webRetrievalWithCitations({ query: userPrompt });
            aiResponseContent = response.answer;
            if (response.citations && response.citations.length > 0) {
                toolUsages.push({
                    toolName: 'web_retrieval',
                    input: { query: userPrompt },
                    output: response.citations,
                });
            }
        } else { // builder agent
            const aiResponse = await provideToolReasoningTransparency({ query: userPrompt });
            aiResponseContent = aiResponse.response;
            toolUsages = aiResponse.toolUsages || [];
        }

        await addDoc(messagesRef, {
            userId,
            role: 'assistant',
            content: aiResponseContent || 'Sorry, I could not generate a response.',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            toolUsages,
            isError,
            version: 1,
            history: [{
                action: 'create',
                userId,
                timestamp: new Date(),
            }]
        });

    } catch (error) {
        console.error("AI Error on regeneration:", error);
        await addDoc(messagesRef, {
            userId,
            role: 'assistant',
            content: 'An error occurred while regenerating the response. Please try again.',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            isError: true,
            version: 1,
            history: [{
                action: 'create',
                userId,
                timestamp: new Date(),
            }]
        });
    }

  // Update the thread's timestamp
  await updateDoc(doc(db, 'threads', threadId), {
    updatedAt: serverTimestamp(),
  });

  // Revalidate to show the new assistant message
  revalidatePath(`/chat/${threadId}`);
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
