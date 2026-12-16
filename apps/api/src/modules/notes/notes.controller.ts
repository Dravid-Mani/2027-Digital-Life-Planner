import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateNoteDto, UpdateNoteDto, UpsertJournalEntryDto } from './notes.dto';
import { NotesService } from './notes.service';

@ApiTags('Notes & Journal')
@Controller()
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get('notes')
  listNotes(
    @CurrentUser('id') userId: string,
    @Query('search') search?: string,
    @Query('tag') tag?: string,
    @Query('pinned') pinned?: string,
  ) {
    return this.notesService.listNotes(userId, {
      search,
      tag,
      pinned: pinned === 'true' ? true : pinned === 'false' ? false : undefined,
    });
  }

  @Post('notes')
  createNote(@CurrentUser('id') userId: string, @Body() dto: CreateNoteDto) {
    return this.notesService.createNote(userId, dto);
  }

  @Patch('notes/:id')
  updateNote(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateNoteDto,
  ) {
    return this.notesService.updateNote(userId, id, dto);
  }

  @Delete('notes/:id')
  removeNote(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notesService.removeNote(userId, id);
  }

  @Get('journal')
  @Header('Cache-Control', 'no-store')
  listJournal(
    @CurrentUser('id') userId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.notesService.listJournalEntries(userId, from, to);
  }

  @Put('journal/:date')
  @Header('Cache-Control', 'no-store')
  upsertJournal(
    @CurrentUser('id') userId: string,
    @Param('date') date: string,
    @Body() dto: UpsertJournalEntryDto,
  ) {
    return this.notesService.upsertJournalEntry(userId, date, dto);
  }

  @Delete('journal/:date')
  @Header('Cache-Control', 'no-store')
  removeJournal(
    @CurrentUser('id') userId: string,
    @Param('date') date: string,
  ) {
    return this.notesService.removeJournalEntry(userId, date);
  }
}
