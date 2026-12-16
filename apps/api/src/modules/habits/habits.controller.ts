import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateHabitDto, ToggleHabitLogDto, UpdateHabitDto } from './habits.dto';
import { HabitsService } from './habits.service';

@ApiTags('Habits')
@Controller('habits')
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  @Get()
  list(
    @CurrentUser('id') userId: string,
    @Query('date') date?: string,
    @Query('month') month?: string,
  ) {
    return this.habitsService.list(userId, date, month);
  }

  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateHabitDto) {
    return this.habitsService.create(userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHabitDto,
  ) {
    return this.habitsService.update(userId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.habitsService.remove(userId, id);
  }

  @Put(':id/logs/:date')
  toggleLog(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() dto: ToggleHabitLogDto,
  ) {
    return this.habitsService.toggleLog(userId, id, date, dto);
  }
}
