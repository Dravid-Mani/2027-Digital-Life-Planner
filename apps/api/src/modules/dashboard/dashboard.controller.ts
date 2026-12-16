import { Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard & Search')
@Controller()
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('dashboard')
  getDashboard(
    @CurrentUser('id') userId: string,
    @Query('date') date?: string,
  ) {
    return this.dashboardService.getDashboard(userId, date);
  }

  @Get('search')
  search(
    @CurrentUser('id') userId: string,
    @Query('q') q = '',
    @Query('limit') limit?: string,
  ) {
    return this.dashboardService.globalSearch(userId, q, limit ? Number(limit) : 20);
  }

  @Get('notifications')
  listNotifications(@CurrentUser('id') userId: string) {
    return this.dashboardService.listNotifications(userId);
  }

  @Patch('notifications/:id/read')
  markRead(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.dashboardService.markNotificationRead(userId, id);
  }
}
