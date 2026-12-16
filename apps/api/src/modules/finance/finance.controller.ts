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
import { TransactionType } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import {
  CreateAccountDto,
  CreateSavingsGoalDto,
  CreateTransactionDto,
  UpdateAccountDto,
  UpdateSavingsGoalDto,
  UpdateTransactionDto,
  UpsertBudgetDto,
} from './finance.dto';
import { FinanceService } from './finance.service';

@ApiTags('Finance')
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('summary')
  @Header('Cache-Control', 'no-store')
  getSummary(
    @CurrentUser('id') userId: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) : undefined;
    return this.financeService.getSummary(userId, y, m);
  }

  @Get('accounts')
  @Header('Cache-Control', 'no-store')
  listAccounts(@CurrentUser('id') userId: string) {
    return this.financeService.listAccounts(userId);
  }

  @Post('accounts')
  @Header('Cache-Control', 'no-store')
  createAccount(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAccountDto,
  ) {
    return this.financeService.createAccount(userId, dto);
  }

  @Patch('accounts/:id')
  @Header('Cache-Control', 'no-store')
  updateAccount(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountDto,
  ) {
    return this.financeService.updateAccount(userId, id, dto);
  }

  @Get('transactions')
  @Header('Cache-Control', 'no-store')
  listTransactions(
    @CurrentUser('id') userId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: TransactionType,
    @Query('category') category?: string,
    @Query('accountId') accountId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.financeService.listTransactions(userId, {
      from,
      to,
      type,
      category,
      accountId,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('transactions')
  @Header('Cache-Control', 'no-store')
  createTransaction(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateTransactionDto,
  ) {
    return this.financeService.createTransaction(userId, dto);
  }

  @Patch('transactions/:id')
  @Header('Cache-Control', 'no-store')
  updateTransaction(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.financeService.updateTransaction(userId, id, dto);
  }

  @Delete('transactions/:id')
  @Header('Cache-Control', 'no-store')
  removeTransaction(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.financeService.removeTransaction(userId, id);
  }

  @Get('budgets')
  @Header('Cache-Control', 'no-store')
  listBudgets(
    @CurrentUser('id') userId: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) : undefined;
    return this.financeService.listBudgets(userId, y, m);
  }

  @Put('budgets')
  @Header('Cache-Control', 'no-store')
  upsertBudget(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertBudgetDto,
  ) {
    return this.financeService.upsertBudget(userId, dto);
  }

  @Get('savings-goals')
  @Header('Cache-Control', 'no-store')
  listSavingsGoals(@CurrentUser('id') userId: string) {
    return this.financeService.listSavingsGoals(userId);
  }

  @Post('savings-goals')
  @Header('Cache-Control', 'no-store')
  createSavingsGoal(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateSavingsGoalDto,
  ) {
    return this.financeService.createSavingsGoal(userId, dto);
  }

  @Patch('savings-goals/:id')
  @Header('Cache-Control', 'no-store')
  updateSavingsGoal(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSavingsGoalDto,
  ) {
    return this.financeService.updateSavingsGoal(userId, id, dto);
  }
}
