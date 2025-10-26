import { Transaction } from '@/types';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils'; // cn is used for conditional class names

// --- Risk Level Configuration ---
type RiskLevel = 'low' | 'medium' | 'high';

/**
 * Determines the risk level based on the transaction amount.
 * @param amount - The transaction amount
 * @returns 'low', 'medium', or 'high'
 */
const getAmountRisk = (amount: number): RiskLevel => {
  if (amount > 10000) return 'high';
  if (amount >= 2000) return 'medium';
  return 'low';
};

/**
 * Maps the risk level to Tailwind CSS classes for colored left border
 */
const riskClasses: Record<RiskLevel, string> = {
  low: 'border-l-4 border-green-500',
  medium: 'border-l-4 border-orange-500',
  high: 'border-l-4 border-red-600',
};

interface TransactionCardProps {
  transaction: Transaction;
  onClick?: () => void;
  isMentorView?: boolean; // Whether we're rendering for mentor dashboard
}

export function TransactionCard({
  transaction,
  onClick,
  isMentorView = false
}: TransactionCardProps) {
  // Status config
  const statusConfig = {
    approved: {
      icon: CheckCircle2,
      badge: 'success',
      bgClass: 'bg-success-light',
      iconClass: 'text-success'
    },
    pending_approval: {
      icon: Clock,
      badge: 'warning',
      bgClass: 'bg-warning-light',
      iconClass: 'text-warning'
    },
    rejected: {
      icon: XCircle,
      badge: 'destructive',
      bgClass: 'bg-destructive-light',
      iconClass: 'text-destructive'
    }
  };

  const config = statusConfig[transaction.status] || statusConfig.pending_approval;
  const Icon = config.icon;

  // --- Risk logic ---
  const safeAmount = transaction.amount ?? 0;
  const riskLevel = getAmountRisk(safeAmount);
  const amountRiskClass = isMentorView ? riskClasses[riskLevel] : '';

  // Clickable rules
  const isClickable = transaction.status === 'pending_approval' || (isMentorView && onClick);

  return (
    <Card
      className={cn(
        'p-6 transition-all',
        isClickable ? 'cursor-pointer hover:shadow-md hover:scale-[1.02]' : 'cursor-default',
        amountRiskClass
      )}
      onClick={isClickable ? onClick : undefined}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 overflow-hidden">
          <div className={cn('p-3 rounded-lg flex-shrink-0', config.bgClass)}>
            <Icon className={cn('h-8 w-8', config.iconClass)} />
          </div>
          <div className="overflow-hidden">
            <p className="font-bold text-xl text-foreground truncate">{transaction.vendor ?? 'Unknown Vendor'}</p>
            <p className="text-lg text-muted-foreground">
              {transaction.timestamp
                ? new Date(transaction.timestamp).toLocaleDateString('en-IN')
                : '—'}
            </p>
          </div>
        </div>

        <div className="text-right flex-shrink-0">
          <p
            className={cn(
              'font-bold text-2xl text-foreground',
              isMentorView && riskLevel === 'high' && 'text-red-600'
            )}
          >
            {transaction.amount != null ? `₹${safeAmount.toLocaleString('en-IN')}` : '—'}
          </p>

          <Badge variant={config.badge as any} className="mt-2 text-base px-3 py-1 capitalize">
            {transaction.status?.replace('_', ' ') ?? 'pending'}
          </Badge>
        </div>
      </div>
    </Card>
  );
}
