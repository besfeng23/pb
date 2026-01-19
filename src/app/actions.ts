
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
import type { Thread } from '@/lib/types';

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

    await addDoc(messagesRef, {
        userId,
        role: 'user',
        content,
        createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'threads', threadId), {
        updatedAt: serverTimestamp(),
    });

    revalidatePath(`/chat/${threadId}`);
    
    // Call AI
    try {
        const aiResponse = await provideToolReasoningTransparency({ query: content });

        await addDoc(messagesRef, {
            userId, // Associate AI message with user too
            role: 'assistant',
            content: aiResponse.response || 'Sorry, I could not generate a response.',
            createdAt: serverTimestamp(),
            toolUsages: aiResponse.toolUsages || [],
        });
    } catch (error) {
        console.error("AI Error:", error);
        await addDoc(messagesRef, {
            userId, // Associate AI message with user too
            role: 'assistant',
            content: 'An error occurred while processing your request. Please try again.',
            createdAt: serverTimestamp(),
            isError: true,
        });
    }
    
    revalidatePath(`/chat/${threadId}`);
}
