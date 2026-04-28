// src/modules/chat/chat.service.ts
import { prisma } from "../../shared/utils/prisma";
import { logger } from "../../shared/utils/logger";
import {
  CreateConversationDto,
  SendMessageDto,
  EditMessageDto,
  ConversationDto,
  MessageDto,
  UserPublicProfile,
  PaginatedResult,
} from "../../shared/types";
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
} from "../../shared/utils/errors";
import { Prisma } from "@prisma/client";

// ─── Mappers ────────────────────────────────────────────────────────────────

function toUserProfile(user: {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isOnline: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
}): UserPublicProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    isOnline: user.isOnline,
    lastSeenAt: user.lastSeenAt,
    createdAt: user.createdAt,
  };
}

function toMessageDto(msg: {
  id: string;
  conversationId: string;
  sender: Parameters<typeof toUserProfile>[0];
  content: string;
  type: any;
  isEdited: boolean;
  isDeleted: boolean;
  metadata: any;
  createdAt: Date;
  updatedAt: Date;
}): MessageDto {
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    sender: toUserProfile(msg.sender),
    content: msg.isDeleted ? "[Message deleted]" : msg.content,
    type: msg.type,
    isEdited: msg.isEdited,
    isDeleted: msg.isDeleted,
    metadata: msg.isDeleted
      ? null
      : (msg.metadata as Record<string, unknown> | null),
    createdAt: msg.createdAt,
    updatedAt: msg.updatedAt,
  };
}

const MESSAGE_WITH_SENDER = {
  sender: {
    select: {
      id: true,
      email: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      isOnline: true,
      lastSeenAt: true,
      createdAt: true,
    },
  },
} as const;

// ─── Service ─────────────────────────────────────────────────────────────────

export class ChatService {
  // ── Conversations ──────────────────────────────────────────────────────────

  async createConversation(
    actorId: string,
    dto: CreateConversationDto,
  ): Promise<ConversationDto> {
    if (dto.type === "GROUP" && !dto.name) {
      throw new BadRequestError("Group conversations require a name");
    }

    const allMemberIds = [...new Set([actorId, ...dto.memberIds])];

    // For DIRECT: check if conversation already exists
    if (dto.type === "DIRECT") {
      if (allMemberIds.length !== 2) {
        throw new BadRequestError(
          "Direct conversations must have exactly 2 members",
        );
      }

      const existing = await prisma.conversation.findFirst({
        where: {
          type: "DIRECT",
          members: {
            every: { userId: { in: allMemberIds } },
          },
          AND: [
            { members: { some: { userId: allMemberIds[0] } } },
            { members: { some: { userId: allMemberIds[1] } } },
          ],
        },
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  username: true,
                  displayName: true,
                  avatarUrl: true,
                  isOnline: true,
                  lastSeenAt: true,
                  createdAt: true,
                },
              },
            },
          },
          messages: {
            take: 1,
            orderBy: { createdAt: "desc" },
            include: MESSAGE_WITH_SENDER,
          },
        },
      });

      if (existing) return this.mapConversation(existing);
    }

    const conversation = await prisma.conversation.create({
      data: {
        type: dto.type,
        name: dto.name,
        members: {
          create: allMemberIds.map((uid) => ({ userId: uid })),
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                username: true,
                displayName: true,
                avatarUrl: true,
                isOnline: true,
                lastSeenAt: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: MESSAGE_WITH_SENDER,
        },
      },
    });

    logger.info("Conversation created", {
      conversationId: conversation.id,
      type: dto.type,
    });
    return this.mapConversation(conversation);
  }

  async getConversations(userId: string): Promise<ConversationDto[]> {
    const conversations = await prisma.conversation.findMany({
      where: {
        members: { some: { userId } },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                username: true,
                displayName: true,
                avatarUrl: true,
                isOnline: true,
                lastSeenAt: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: MESSAGE_WITH_SENDER,
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return conversations.map((c: Parameters<typeof this.mapConversation>[0]) =>
      this.mapConversation(c),
    );
  }

  async getConversationById(
    userId: string,
    conversationId: string,
  ): Promise<ConversationDto> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                username: true,
                displayName: true,
                avatarUrl: true,
                isOnline: true,
                lastSeenAt: true,
                createdAt: true,
              },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: MESSAGE_WITH_SENDER,
        },
      },
    });

    if (!conversation) throw new NotFoundError("Conversation");

    const isMember = conversation.members.some(
      (m: { userId: string }) => m.userId === userId,
    );
    if (!isMember)
      throw new ForbiddenError("You are not a member of this conversation");

    return this.mapConversation(conversation);
  }

  // ── Messages ───────────────────────────────────────────────────────────────

  async sendMessage(
    senderId: string,
    dto: SendMessageDto,
  ): Promise<MessageDto> {
    await this.assertMember(senderId, dto.conversationId);

    const message = await prisma.message.create({
      data: {
        conversationId: dto.conversationId,
        senderId,
        content: dto.content,
        type: dto.type ?? "TEXT",
        metadata: (dto.metadata as Prisma.JsonValue) ?? undefined,
      },
      include: MESSAGE_WITH_SENDER,
    });

    // Bump conversation updatedAt for ordering
    await prisma.conversation.update({
      where: { id: dto.conversationId },
      data: { updatedAt: new Date() },
    });

    return toMessageDto(message as any);
  }

  async getMessages(
    userId: string,
    conversationId: string,
    cursor?: string,
    limit = 50,
  ): Promise<PaginatedResult<MessageDto>> {
    await this.assertMember(userId, conversationId);

    const take = Math.min(limit, 100);

    const messages = await prisma.message.findMany({
      where: { conversationId },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: take + 1, // fetch one extra to check hasMore
      orderBy: { createdAt: "desc" },
      include: MESSAGE_WITH_SENDER,
    });

    const hasMore = messages.length > take;
    const data = messages.slice(0, take).map(toMessageDto);
    const nextCursor = hasMore ? (data[data.length - 1]?.id ?? null) : null;

    return { data, nextCursor, hasMore };
  }

  async editMessage(
    userId: string,
    messageId: string,
    dto: EditMessageDto,
  ): Promise<MessageDto> {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundError("Message");
    if (message.senderId !== userId)
      throw new ForbiddenError("Cannot edit another user's message");
    if (message.isDeleted)
      throw new BadRequestError("Cannot edit a deleted message");

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { content: dto.content, isEdited: true },
      include: MESSAGE_WITH_SENDER,
    });

    return toMessageDto(updated);
  }

  async deleteMessage(userId: string, messageId: string): Promise<MessageDto> {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundError("Message");
    if (message.senderId !== userId)
      throw new ForbiddenError("Cannot delete another user's message");

    const updated = await prisma.message.update({
      where: { id: messageId },
      data: { isDeleted: true, content: "[Message deleted]" },
      include: MESSAGE_WITH_SENDER,
    });

    return toMessageDto(updated);
  }

  async markAsRead(userId: string, conversationId: string): Promise<void> {
    await this.assertMember(userId, conversationId);

    await prisma.conversationMember.updateMany({
      where: { conversationId, userId },
      data: { lastReadAt: new Date() },
    });
  }

  // ── Private Helpers ────────────────────────────────────────────────────────

  private async assertMember(
    userId: string,
    conversationId: string,
  ): Promise<void> {
    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!member)
      throw new ForbiddenError("You are not a member of this conversation");
  }

  private mapConversation(conv: {
    id: string;
    type: any;
    name: string | null;
    createdAt: Date;
    updatedAt: Date;
    members: Array<{ user: Parameters<typeof toUserProfile>[0] }>;
    messages: Array<Parameters<typeof toMessageDto>[0]>;
  }): ConversationDto {
    return {
      id: conv.id,
      type: conv.type,
      name: conv.name,
      members: conv.members.map((m) => toUserProfile(m.user)),
      lastMessage: conv.messages[0] ? toMessageDto(conv.messages[0]) : null,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    };
  }
}
