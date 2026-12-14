import { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Download,
  Lock,
  Receipt,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  LedgerEntry,
  LedgerEntryType,
  Member,
  STARTING_CREDITS,
  SessionBooking,
  buildLedgerCsv,
  computeEscrowCredits,
  computeMemberBalance,
  formatSlotTime,
} from '../store/skillswapStore';

interface WalletViewProps {
  activeMember: Member;
  ledger: LedgerEntry[];
  sessions: SessionBooking[];
  onExportSuccess: (filename: string) => void;
}

const LEDGER_BADGE: Record<LedgerEntryType, { label: string; style: string }> = {
  BOOKING_DEBIT: {
    label: 'Booking Debit',
    style:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  },
  CANCELLATION_REFUND: {
    label: 'Cancellation Refund',
    style:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800',
  },
  MENTOR_EARNING: {
    label: 'Mentor Earning',
    style:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
  },
};

export function WalletView({
  activeMember,
  ledger,
  sessions,
  onExportSuccess,
}: WalletViewProps) {
  const memberEntries = useMemo(
    () =>
      ledger
        .filter((e) => e.memberId === activeMember.id)
        .sort((a, b) => b.timestamp - a.timestamp),
    [ledger, activeMember.id],
  );

  const balance = computeMemberBalance(activeMember.id, ledger);
  const escrow = computeEscrowCredits(activeMember.id, sessions);

  const totalEarned = memberEntries
    .filter((e) => e.type === 'MENTOR_EARNING')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalSpentNet = memberEntries
    .filter((e) => e.type === 'BOOKING_DEBIT' || e.type === 'CANCELLATION_REFUND')
    .reduce((sum, e) => sum + e.amount, 0);

  const handleDownloadCsv = () => {
    const csv = buildLedgerCsv(activeMember.name, memberEntries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const slug = activeMember.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `skillswap-ledger-${slug}.csv`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportSuccess(filename);
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-[#5B4BFF] via-indigo-600 to-[#EC4899] p-5 text-white shadow-md shadow-indigo-500/15">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-100">
              Available Balance
            </span>
            <Wallet className="h-4 w-4 text-indigo-200" />
          </div>
          <p className="font-display mt-2 text-3xl font-extrabold tracking-tight">
            {balance} {balance === 1 ? 'Credit' : 'Credits'}
          </p>
          <p className="mt-1.5 text-[11px] text-indigo-100/90">
            {STARTING_CREDITS} starting + ({balance - STARTING_CREDITS >= 0 ? `+${balance - STARTING_CREDITS}` : balance - STARTING_CREDITS} ledger net)
          </p>
        </div>

        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Held in Escrow
            </span>
            <Lock className="h-4 w-4 text-[#FF7849]" />
          </div>
          <p className="font-display mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {escrow} {escrow === 1 ? 'Credit' : 'Credits'}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Locked in active Booked sessions
          </p>
        </div>

        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Mentor Earnings
            </span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            +{totalEarned} {totalEarned === 1 ? 'Credit' : 'Credits'}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Earned from completed peer sessions
          </p>
        </div>

        <div className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Net Learning Spend
            </span>
            <ArrowUpRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="font-display mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {Math.abs(totalSpentNet)} {Math.abs(totalSpentNet) === 1 ? 'Credit' : 'Credits'}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Debits minus cancellation refunds
          </p>
        </div>
      </div>

      {/* Transaction Ledger */}
      <div className="rounded-2xl border border-[#ECEAE4] bg-white shadow-[0_10px_28px_-14px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Immutable Credit Ledger ({memberEntries.length} entries)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Every balance is derived live from {STARTING_CREDITS} starting Credits + transaction log.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </button>
        </div>

        {memberEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Coins className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
              No ledger transactions yet
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              {activeMember.name} still has all {STARTING_CREDITS} starting Credits ready to spend.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-5 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Session / Offer</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {memberEntries.map((entry) => {
                  const badge = LEDGER_BADGE[entry.type];
                  const isPositive = entry.amount > 0;
                  return (
                    <tr
                      key={entry.transactionId}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-700 dark:text-slate-200">
                        {entry.transactionId}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${badge.style}`}
                        >
                          {entry.type === 'CANCELLATION_REFUND' && (
                            <RefreshCw className="h-2.5 w-2.5" />
                          )}
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.relatedSessionId} / {entry.relatedOfferId}
                      </td>
                      <td className="max-w-xs px-4 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                        {entry.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-500 dark:text-slate-400">
                        {formatSlotTime(entry.timestamp)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-3.5 text-right font-extrabold ${
                          isPositive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : entry.amount === 0
                              ? 'text-slate-500'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isPositive ? `+${entry.amount}` : entry.amount}{' '}
                        {Math.abs(entry.amount) === 1 ? 'Credit' : 'Credits'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
