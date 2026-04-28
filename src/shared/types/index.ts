// src/shared/types/index.ts

import { Request } from 'express';

// ─────────────────────────────────────────────
//  Prisma enum mirrors (avoids needing generated client at type-check time)
// ─────────────────────────────────────────────
export type ConversationType = 'DIRECT' | 'GROUP';
export type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM';
export type CallType = 'AUDIO' | 'VIDEO';
export type CallStatus = 'PENDING' | 'ACTIVE' | 'ENDED' | 'DECLINED' | 'MISSED';

// ─────────────────────────────────────────────
//  Auth & Identity
// ─────────────────────────────────────────────
export interface JwtPayload {
  sub: string;    // user id
  email: string;
  username: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// ─────────────────────────────────────────────
//  User DTOs
// ─────────────────────────────────────────────
export interface UserPublicProfile {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
}

export interface RegisterDto {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RefreshTokenDto {
  refreshToken: string;
}

// ─────────────────────────────────────────────
//  Conversation DTOs
// ─────────────────────────────────────────────
export interface CreateConversationDto {
  type: ConversationType;
  memberIds: string[];  // user ids to add (excluding self)
  name?: string;        // required for GROUP
}

export interface ConversationDto {
  id: string;
  type: ConversationType;
  name: string | null;
  members: UserPublicProfile[];
  lastMessage: MessageDto | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─────────────────────────────────────────────
//  Message DTOs
// ─────────────────────────────────────────────
export interface SendMessageDto {
  conversationId: string;
  content: string;
  type?: MessageType;
  metadata?: Record<string, unknown>;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  sender: UserPublicProfile;
  content: string;
  type: MessageType;
  isEdited: boolean;
  isDeleted: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EditMessageDto {
  content: string;
}

export interface PaginationQuery {
  cursor?: string;   // message id for cursor pagination
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

// ─────────────────────────────────────────────
//  Call / Signaling DTOs
// ─────────────────────────────────────────────
export interface InitiateCallDto {
  receiverId: string;
  type: CallType;
}

export interface CallSessionDto {
  id: string;
  initiator: UserPublicProfile;
  receiver: UserPublicProfile;
  type: CallType;
  status: CallStatus;
  startedAt: Date | null;
  endedAt: Date | null;
  duration: number | null;
  createdAt: Date;
}

// ─────────────────────────────────────────────
//  Socket.io Event Payloads
// ─────────────────────────────────────────────
export interface SocketMessagePayload {
  conversationId: string;
  content: string;
  type?: MessageType;
  metadata?: Record<string, unknown>;
}

export interface SocketTypingPayload {
  conversationId: string;
  isTyping: boolean;
}

export interface SocketReadPayload {
  conversationId: string;
}

// WebRTC Signaling payloads
export interface SignalingOfferPayload {
  callId: string;
  receiverId: string;
  callType: CallType;
  sdp: RTCSessionDescriptionInit;
}

export interface SignalingAnswerPayload {
  callId: string;
  callerId: string;
  sdp: RTCSessionDescriptionInit;
}

export interface SignalingIceCandidatePayload {
  callId: string;
  targetUserId: string;
  candidate: RTCIceCandidateInit;
}

export interface SignalingCallActionPayload {
  callId: string;
  targetUserId?: string;
}

// ─────────────────────────────────────────────
//  API Response wrapper
// ─────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}

// ─────────────────────────────────────────────
//  Socket.io — server-side typed events
// ─────────────────────────────────────────────
export interface ServerToClientEvents {
  'message:new': (message: MessageDto) => void;
  'message:edited': (message: MessageDto) => void;
  'message:deleted': (payload: { messageId: string; conversationId: string }) => void;
  'user:typing': (payload: { userId: string; conversationId: string; isTyping: boolean }) => void;
  'user:online': (payload: { userId: string; isOnline: boolean }) => void;
  'messages:read': (payload: { userId: string; conversationId: string }) => void;

  // WebRTC Signaling
  'call:incoming': (payload: { callId: string; caller: UserPublicProfile; callType: CallType }) => void;
  'call:offer': (payload: SignalingOfferPayload) => void;
  'call:answer': (payload: SignalingAnswerPayload) => void;
  'call:ice-candidate': (payload: SignalingIceCandidatePayload) => void;
  'call:accepted': (payload: { callId: string }) => void;
  'call:declined': (payload: { callId: string; reason?: string }) => void;
  'call:ended': (payload: { callId: string; duration?: number }) => void;
  'call:failed': (payload: { callId: string; error: string }) => void;

  // System
  'error': (payload: { message: string; code: string }) => void;
}

export interface ClientToServerEvents {
  'message:send': (payload: SocketMessagePayload, ack: (msg: MessageDto | null) => void) => void;
  'message:typing': (payload: SocketTypingPayload) => void;
  'messages:read': (payload: SocketReadPayload) => void;

  // WebRTC Signaling
  'call:initiate': (payload: Omit<SignalingOfferPayload, 'sdp'> & { callType: CallType }) => void;
  'call:offer': (payload: SignalingOfferPayload) => void;
  'call:answer': (payload: SignalingAnswerPayload) => void;
  'call:ice-candidate': (payload: SignalingIceCandidatePayload) => void;
  'call:accept': (payload: SignalingCallActionPayload) => void;
  'call:decline': (payload: SignalingCallActionPayload & { reason?: string }) => void;
  'call:end': (payload: SignalingCallActionPayload) => void;
}

export interface InterServerEvents {
  ping: () => void;
}

export interface SocketData {
  user: JwtPayload;
}

// RTCSessionDescriptionInit & RTCIceCandidateInit stubs (no browser DOM needed)
export interface RTCSessionDescriptionInit {
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';
  sdp?: string;
}

export interface RTCIceCandidateInit {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}
