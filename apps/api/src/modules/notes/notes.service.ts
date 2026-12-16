import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNoteDto, UpdateNoteDto, UpsertJournalEntryDto } from './notes.dto';

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async listNotes(
    userId: string,
    query: { search?: string; tag?: string; pinned?: boolean },
  ) {
    const notes = await this.prisma.note.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(query.pinned !== undefined ? { isPinned: query.pinned } : {}),
        ...(query.tag ? { tags: { has: query.tag } } : {}),
        ...(query.search
          ? {
              OR: [
                { title: { contains: query.search, mode: 'insensitive' as const } },
                { content: { contains: query.search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
    });

    return { data: notes };
  }

  async createNote(userId: string, dto: CreateNoteDto) {
    const note = await this.prisma.note.create({
      data: {
        userId,
        title: dto.title.trim(),
        content: dto.content,
        tags: dto.tags?.map((t) => t.trim()).filter(Boolean) || [],
        isPinned: dto.isPinned ?? false,
        isQuickScratchpad: dto.isQuickScratchpad ?? false,
        colorToken: dto.colorToken || null,
      },
    });
    return { data: note };
  }

  async updateNote(userId: string, id: string, dto: UpdateNoteDto) {
    const existing = await this.prisma.note.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Note not found');
    }

    const updated = await this.prisma.note.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.tags !== undefined
          ? { tags: dto.tags.map((t) => t.trim()).filter(Boolean) }
          : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
        ...(dto.isQuickScratchpad !== undefined
          ? { isQuickScratchpad: dto.isQuickScratchpad }
          : {}),
        ...(dto.colorToken !== undefined ? { colorToken: dto.colorToken } : {}),
      },
    });
    return { data: updated };
  }

  async removeNote(userId: string, id: string) {
    const existing = await this.prisma.note.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Note not found');
    }

    await this.prisma.note.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { data: { deleted: true } };
  }

  async listJournalEntries(userId: string, from?: string, to?: string) {
    const entries = await this.prisma.journalEntry.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(from || to
          ? {
              entryDate: {
                ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}),
                ...(to ? { lte: new Date(`${to}T00:00:00Z`) } : {}),
              },
            }
          : {}),
      },
      orderBy: { entryDate: 'desc' },
    });
    return { data: entries };
  }

  async upsertJournalEntry(
    userId: string,
    dateStr: string,
    dto: UpsertJournalEntryDto,
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestException('Date must be YYYY-MM-DD');
    }
    const entryDate = new Date(`${dateStr}T00:00:00Z`);

    const entry = await this.prisma.journalEntry.upsert({
      where: { userId_entryDate: { userId, entryDate } },
      create: {
        userId,
        entryDate,
        mood: dto.mood ?? null,
        gratitude: dto.gratitude?.trim() || null,
        reflection: dto.reflection?.trim() || null,
        isPrivate: dto.isPrivate ?? false,
      },
      update: {
        deletedAt: null,
        ...(dto.mood !== undefined ? { mood: dto.mood } : {}),
        ...(dto.gratitude !== undefined
          ? { gratitude: dto.gratitude?.trim() || null }
          : {}),
        ...(dto.reflection !== undefined
          ? { reflection: dto.reflection?.trim() || null }
          : {}),
        ...(dto.isPrivate !== undefined ? { isPrivate: dto.isPrivate } : {}),
      },
    });
    return { data: entry };
  }

  async removeJournalEntry(userId: string, dateStr: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new BadRequestException('Date must be YYYY-MM-DD');
    }
    const entryDate = new Date(`${dateStr}T00:00:00Z`);

    const existing = await this.prisma.journalEntry.findFirst({
      where: { userId, entryDate, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Journal entry not found');
    }

    await this.prisma.journalEntry.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
    return { data: { deleted: true } };
  }
}
