import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '@/app/auth-context';
import { api } from '@/lib/api-client';
import { formatCurrency } from '@/lib/currency';
import { formatDisplayDate, toDateKey } from '@/lib/date';
import type {
  AccountType,
  BudgetItem,
  FinancialAccount,
  FinancialTransaction,
  FinanceSummary,
  SavingsGoal,
  TransactionType,
} from '@/types/api';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/input';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
} from '@/components/shared/states';
import { useToast } from '@/components/ui/toast';

export function FinancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const now = React.useMemo(() => new Date(), []);
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const currency = user?.preferences?.currencyCode || 'INR';
  const locale = user?.preferences?.locale || 'en-IN';

  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [accModalOpen, setAccModalOpen] = React.useState(false);
  const [deleteTxId, setDeleteTxId] = React.useState<string | null>(null);

  // Account form
  const [accName, setAccName] = React.useState('');
  const [accType, setAccType] = React.useState<AccountType>('CHECKING');
  const [accBalance, setAccBalance] = React.useState('0');

  // Transaction form
  const [txAccountId, setTxAccountId] = React.useState('');
  const [txType, setTxType] = React.useState<TransactionType>('EXPENSE');
  const [txCategory, setTxCategory] = React.useState('Groceries');
  const [txAmount, setTxAmount] = React.useState('');
  const [txDate, setTxDate] = React.useState(() => toDateKey());
  const [txDesc, setTxDesc] = React.useState('');

  // Budget quick form
  const [budgetCat, setBudgetCat] = React.useState('Groceries');
  const [budgetLimit, setBudgetLimit] = React.useState('');

  const { data: summary, isLoading, error, refetch } = useQuery({
    queryKey: ['finance', 'summary', year, month],
    queryFn: () =>
      api
        .get<{ data: FinanceSummary }>(`/finance/summary?year=${year}&month=${month}`)
        .then((r) => r.data),
  });

  const { data: accounts } = useQuery({
    queryKey: ['finance', 'accounts'],
    queryFn: () =>
      api.get<{ data: FinancialAccount[] }>('/finance/accounts').then((r) => r.data),
  });

  const { data: transactions } = useQuery({
    queryKey: ['finance', 'transactions'],
    queryFn: () =>
      api
        .get<{ data: FinancialTransaction[] }>('/finance/transactions?limit=30')
        .then((r) => r.data),
  });

  const { data: budgets } = useQuery({
    queryKey: ['finance', 'budgets', year, month],
    queryFn: () =>
      api
        .get<{ data: BudgetItem[] }>(`/finance/budgets?year=${year}&month=${month}`)
        .then((r) => r.data),
  });

  const { data: savingsGoals } = useQuery({
    queryKey: ['finance', 'savings-goals'],
    queryFn: () =>
      api.get<{ data: SavingsGoal[] }>('/finance/savings-goals').then((r) => r.data),
  });

  React.useEffect(() => {
    if (accounts?.length && !txAccountId) {
      setTxAccountId(accounts[0].id);
    }
  }, [accounts, txAccountId]);

  const invalidateFinance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['finance'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/finance/accounts', {
        name: accName,
        type: accType,
        balance: Number(accBalance || 0),
      });
      await invalidateFinance();
      notify('Account created');
      setAccName('');
      setAccBalance('0');
      setAccModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create account', 'error');
    }
  };

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/finance/transactions', {
        accountId: txAccountId,
        type: txType,
        category: txCategory,
        amount: Number(txAmount),
        transactionDate: txDate,
        description: txDesc || undefined,
      });
      await invalidateFinance();
      notify('Transaction recorded');
      setTxAmount('');
      setTxDesc('');
      setTxModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to record transaction', 'error');
    }
  };

  const handleDeleteTx = async () => {
    if (!deleteTxId) return;
    await api.delete(`/finance/transactions/${deleteTxId}`);
    await invalidateFinance();
    notify('Transaction deleted & balance reconciled');
    setDeleteTxId(null);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetLimit) return;
    await api.put('/finance/budgets', {
      category: budgetCat,
      period: 'MONTHLY',
      year,
      month,
      limitAmount: Number(budgetLimit),
    });
    await invalidateFinance();
    notify('Monthly budget updated');
    setBudgetLimit('');
  };

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (error || !summary) return <ErrorBanner message="Failed to load finance data" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif-editorial text-2xl font-bold text-[#172033]">
            Financial Planner
          </h1>
          <p className="text-sm text-[#64748B]">
            Atomic account balances, monthly budgets, savings goals, and net worth in {currency}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setAccModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Account
          </Button>
          <Button size="sm" onClick={() => setTxModalOpen(true)}>
            <Plus className="h-4 w-4" /> Record Transaction
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Monthly Income</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#172033]">
            {formatCurrency(summary.totalIncome, currency, locale)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Monthly Expenses</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#172033]">
            {formatCurrency(summary.totalExpenses, currency, locale)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Savings Rate</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#34D399]">
            {summary.savingsRatePercent}%
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-[#64748B]">Net Worth</p>
          <p className="tabular-nums mt-1 text-xl font-bold text-[#6D28D9]">
            {formatCurrency(summary.netWorth, currency, locale)}
          </p>
        </Card>
      </div>

      {/* Accounts + Category Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#34D399]" />
              <span>Accounts</span>
            </CardTitle>
          </CardHeader>
          {!accounts?.length ? (
            <EmptyState
              title="No financial accounts"
              description="Add a checking, savings, or cash account to start tracking."
              actionLabel="Add Account"
              onAction={() => setAccModalOpen(true)}
            />
          ) : (
            <div className="space-y-2">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-[#172033]">{acc.name}</p>
                    <p className="text-xs text-[#64748B]">{acc.type}</p>
                  </div>
                  <span className="tabular-nums font-bold text-[#172033]">
                    {formatCurrency(acc.balance, currency, locale)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Category Spending vs. Budget</CardTitle>
          </CardHeader>
          {summary.categoryBreakdown.length === 0 ? (
            <p className="text-sm text-[#64748B]">Record expenses to view category breakdown.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.categoryBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatCurrency(Number(val), currency, locale)} />
                  <Bar dataKey="spent" name="Spent" fill="#6D28D9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Budgets & Savings Goals */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly Budgets</CardTitle>
          </CardHeader>
          <form onSubmit={handleSaveBudget} className="mb-4 flex flex-wrap gap-2">
            <Input
              className="flex-1"
              value={budgetCat}
              onChange={(e) => setBudgetCat(e.target.value)}
              placeholder="Category"
            />
            <Input
              type="number"
              className="w-32"
              value={budgetLimit}
              onChange={(e) => setBudgetLimit(e.target.value)}
              placeholder="Limit"
            />
            <Button type="submit" size="sm">
              Set
            </Button>
          </form>
          <div className="space-y-2.5">
            {(budgets || []).map((b) => (
              <div key={b.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                <div className="mb-1 flex justify-between font-semibold">
                  <span>{b.category}</span>
                  <span className="tabular-nums">
                    {formatCurrency(b.actualSpent, currency, locale)} /{' '}
                    {formatCurrency(b.limitAmount, currency, locale)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      b.percentUsed > 100 ? 'bg-rose-500' : 'bg-[#34D399]'
                    }`}
                    style={{ width: `${Math.min(100, b.percentUsed)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Savings Goals &amp; Emergency Fund</CardTitle>
          </CardHeader>
          {!savingsGoals?.length ? (
            <p className="text-sm text-[#64748B]">No savings goals configured yet.</p>
          ) : (
            <div className="space-y-3">
              {savingsGoals.map((sg) => (
                <div key={sg.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                  <div className="mb-1 flex items-center justify-between font-semibold">
                    <span>{sg.name}</span>
                    <span className="tabular-nums">
                      {formatCurrency(sg.currentAmount, currency, locale)} /{' '}
                      {formatCurrency(sg.targetAmount, currency, locale)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#38BDF8]"
                      style={{ width: `${sg.progressPercent || 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        {!transactions?.length ? (
          <EmptyState
            title="No transactions yet"
            description="Record your income or expenses to track cash flow."
            actionLabel="Record Transaction"
            onAction={() => setTxModalOpen(true)}
          />
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#172033]">
                    {tx.description || tx.category}
                  </p>
                  <p className="tabular-nums text-xs text-[#64748B]">
                    {formatDisplayDate(tx.transactionDate, 'd MMM yyyy')} · {tx.category} ·{' '}
                    {tx.account?.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={tx.type === 'INCOME' ? 'mint' : 'coral'}>
                    <span className="tabular-nums">
                      {tx.type === 'INCOME' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency, locale)}
                    </span>
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete transaction"
                    onClick={() => setDeleteTxId(tx.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Account Dialog */}
      <Dialog open={accModalOpen} onOpenChange={setAccModalOpen}>
        <DialogContent title="Add Financial Account">
          <form onSubmit={handleCreateAccount} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Account Name</label>
              <Input
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="HDFC Primary Checking"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Type</label>
                <Select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as AccountType)}
                >
                  <option value="CHECKING">Checking</option>
                  <option value="SAVINGS">Savings</option>
                  <option value="CASH">Cash</option>
                  <option value="INVESTMENT">Investment</option>
                  <option value="CREDIT_CARD">Credit Card</option>
                  <option value="LOAN">Loan</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Opening Balance
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAccModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Account</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transaction Dialog */}
      <Dialog open={txModalOpen} onOpenChange={setTxModalOpen}>
        <DialogContent title="Record Transaction">
          <form onSubmit={handleCreateTx} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Type</label>
                <Select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as TransactionType)}
                >
                  <option value="EXPENSE">Expense</option>
                  <option value="INCOME">Income</option>
                  <option value="TRANSFER">Transfer</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Account</label>
                <Select
                  required
                  value={txAccountId}
                  onChange={(e) => setTxAccountId(e.target.value)}
                >
                  {!accounts?.length && <option value="">Create an account first</option>}
                  {accounts?.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Amount</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Date</label>
                <Input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Category</label>
              <Input
                required
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Description</label>
              <Input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setTxModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Record</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTxId)}
        onOpenChange={(o) => !o && setDeleteTxId(null)}
        title="Delete Transaction"
        description="Deleting this transaction will automatically reconcile the account balance."
        confirmLabel="Delete"
        onConfirm={handleDeleteTx}
      />
    </div>
  );
}
