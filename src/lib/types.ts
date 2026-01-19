import { Timestamp } from 'firebase/firestore';

export interface Thread {
  id: string;
  name: string;
  agent: 'builder' | 'universe';
  userId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: Timestamp;
  isError?: boolean;
  toolUsages?: any[];
}
