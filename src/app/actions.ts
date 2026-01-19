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
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { provideToolReasoningTransparency } from '@/ai/flows/provide-tool-reasoning-transparency';
import type { Thread } from '@/lib/types';

export async function createThread(agent: 'builder' | 'universe', userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  const newThreadRef = await addDoc(collection(db, 'threads'), {
    userId,
    agent,
    name: 'New Thread',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  
  revalidatePath('/');
  redirect(`/chat/${newThreadRef.id}`);
}

export async function renameThread(threadId: string, newName: string, userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  const threadRef = doc(db, 'threads', threadId);
  
  // TODO: Add security rule to ensure user owns this thread
  await updateDoc(threadRef, { name: newName });
  
  revalidatePath('/');
  revalidatePath(`/chat/${threadId}`);
}

export async function deleteThread(threadId: string, userId: string) {
  if (!userId) {
    throw new Error('User is not authenticated.');
  }
  
  // TODO: Add security rule to ensure user owns this thread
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
