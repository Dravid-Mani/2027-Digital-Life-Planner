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
import { TaskPriority, TaskStatus } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  BulkTaskActionDto,
  CreateSubtaskDto,
  CreateTaskCategoryDto,
  CreateTaskDto,
  UpdateSubtaskDto,
  UpdateTaskDto,
} from './tasks.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@Controller()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get('tasks')
  list(
    @CurrentUser('id') userId: string,
    @Query('status') status?: TaskStatus,
    @Query('priority') priority?: TaskPriority,
    @Query('goalId') goalId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('dueFrom') dueFrom?: string,
    @Query('dueTo') dueTo?: string,
    @Query('isDailyPriority') isDailyPriority?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.tasksService.list(userId, {
      status,
      priority,
      goalId,
      categoryId,
      dueFrom,
      dueTo,
      isDailyPriority:
        isDailyPriority === 'true' ? true : isDailyPriority === 'false' ? false : undefined,
      search,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('tasks/:id')
  getById(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tasksService.getById(userId, id);
  }

  @Post('tasks')
  create(@CurrentUser('id') userId: string, @Body() dto: CreateTaskDto) {
    return this.tasksService.create(userId, dto);
  }

  @Patch('tasks/bulk')
  bulkUpdate(@CurrentUser('id') userId: string, @Body() dto: BulkTaskActionDto) {
    return this.tasksService.bulkUpdateStatus(userId, dto);
  }

  @Patch('tasks/:id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(userId, id, dto);
  }

  @Delete('tasks/:id')
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tasksService.remove(userId, id);
  }

  @Post('tasks/:id/subtasks')
  addSubtask(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSubtaskDto,
  ) {
    return this.tasksService.addSubtask(userId, id, dto);
  }

  @Patch('tasks/:id/subtasks/:subtaskId')
  updateSubtask(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
    @Body() dto: UpdateSubtaskDto,
  ) {
    return this.tasksService.updateSubtask(userId, id, subtaskId, dto);
  }

  @Delete('tasks/:id/subtasks/:subtaskId')
  removeSubtask(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
  ) {
    return this.tasksService.removeSubtask(userId, id, subtaskId);
  }

  @Get('task-categories')
  listCategories(@CurrentUser('id') userId: string) {
    return this.tasksService.listCategories(userId);
  }

  @Post('task-categories')
  createCategory(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateTaskCategoryDto,
  ) {
    return this.tasksService.createCategory(userId, dto);
  }
}
