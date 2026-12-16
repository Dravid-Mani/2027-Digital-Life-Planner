import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateCalendarEventDto, UpdateCalendarEventDto } from './calendar.dto';
import { CalendarService } from './calendar.service';

@ApiTags('Calendar')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get('feed')
  getFeed(
    @CurrentUser('id') userId: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('types') types?: string,
  ) {
    return this.calendarService.getFeed(userId, from, to, types);
  }

  @Post('events')
  createEvent(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCalendarEventDto,
  ) {
    return this.calendarService.createEvent(userId, dto);
  }

  @Patch('events/:id')
  updateEvent(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.calendarService.updateEvent(userId, id, dto);
  }

  @Delete('events/:id')
  removeEvent(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.calendarService.removeEvent(userId, id);
  }
}
