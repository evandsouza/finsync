import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Transaction } from '@/types';
import { TransactionCard } from '@/components/TransactionCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LogOut, Shield, Copy, Check, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

export default function GuardianDashboard() {
  const { currentUser, logout } = useAuth(); // We use the hook to get the logged-in user
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // --- NEW: Split pending transactions into risk categories ---
  const [highRiskAlerts, setHighRiskAlerts] = useState<Transaction[]>([]);
  const [mediumRisk, setMediumRisk] = useState<Transaction[]>([]);
  const [lowRisk, setLowRisk] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!currentUser) return; // Don't run query if user is not logged in

    // This is the correct query for the Guardian:
    // Find transactions where 'guardianId' matches the logged-in Mentor's ID
    // AND the status is 'pending_approval'.
    const q = query(
      collection(db, 'transactions'),
      where('guardianId', '==', currentUser.uid),
      where('status', '==', 'pending_approval'),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const txns: Transaction[] = [];
        snapshot.forEach((doc) => {
          txns.push({ id: doc.id, ...doc.data() } as Transaction);
        });

        const safeAmount = (tx: Transaction) => tx.amount ?? 0;

        const high = txns.filter(tx => safeAmount(tx) > 10000);
        const medium = txns.filter(tx => safeAmount(tx) >= 2000 && safeAmount(tx) <= 10000);
        const low = txns.filter(tx => safeAmount(tx) < 2000);

        setHighRiskAlerts(high);
        setMediumRisk(medium);
        setLowRisk(low);

        // --- NEW: Toast notifications for new high-risk transactions ---
        snapshot.docChanges().forEach(change => {
          if (change.type === 'added') {
            const data = change.doc.data() as Transaction;
            if (data.amount > 10000) {
              toast.error(`⚠ High-Risk Alert: ₹${data.amount} for ${data.vendor}`, { 
                duration: 10000,
                description: "This transaction is over ₹10,000 and requires the Learner's approval."
              });
            }
          }
        });
      },
      (error) => {
        // --- 🚨 CRITICAL HACKATHON STEP 🚨 ---
        // This complex query will fail without an index.
        // This console.error will print a link to auto-create it in Firebase.
        console.error("Error fetching transactions (NEEDS INDEX?):", error);
        toast.error("Error fetching transactions. Check console for index link.");
      }
    );

    return () => unsubscribe(); // Cleanup listener on unmount
  }, [currentUser]); // Rerun effect if the user changes

  // Logout handler
  const handleLogout = async () => {
    try {
      await logout();
      navigate('/auth');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  // Copy User ID handler
  const copyUserId = () => {
    if (currentUser) {
      navigator.clipboard.writeText(currentUser.uid);
      setCopied(true);
      toast.success('Guardian ID copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24"> {/* Changed to light gray bg */}
      
      {/* Header */}
      <div className="bg-gradient-primary shadow-strong">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary-foreground/20 rounded-xl">
                <Shield className="h-10 w-10 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-primary-foreground">
                  Family Guardian
                </h1>
                <p className="text-primary-foreground/90 text-xl">{currentUser?.fullName}</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={handleLogout} 
              className="text-primary-foreground hover:bg-primary-foreground/20 h-14 w-14"
            >
              <LogOut className="h-7 w-7" />
            </Button>
          </div>

          {/* User ID Card */}
          <Card className="bg-card/95 backdrop-blur-sm shadow-medium">
            <div className="p-6">
              <p className="text-xl text-muted-foreground mb-3">Your Guardian ID</p>
              <div className="flex items-center gap-3">
                <code className="text-base bg-muted px-4 py-3 rounded flex-1 truncate">
                  {currentUser?.uid}
                </code>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={copyUserId}
                  className="h-14"
                >
                  {copied ? <Check className="h-6 w-6 text-green-500" /> : <Copy className="h-6 w-6" />}
                </Button>
              </div>
              <p className="text-base text-muted-foreground mt-3">
                Share this ID with your elder to link accounts
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* === HIGH-RISK ALERTS (RED) === */}
      {highRiskAlerts.length > 0 && (
        <div className="max-w-3xl mx-auto px-4 py-8 mt-6"> {/* Added margin-top */}
          <h2 className="text-3xl font-bold mb-6 text-destructive flex items-center gap-2">
            <AlertTriangle className="h-8 w-8" />
            High-Risk Alerts ({highRiskAlerts.length})
          </h2>
          <div className="space-y-4">
            {highRiskAlerts.map((transaction) => (
              <TransactionCard
                key={transaction.id}
                transaction={transaction}
                onClick={() => navigate(`/approve/${transaction.id}`)}
                isMentorView={true} 
              />
            ))}
          </div>
        </div>
      )}

      {/* === MEDIUM-RISK (ORANGE) === */}
      {mediumRisk.length > 0 && (
        <div className="max-w-3xl mx-auto px-4 pt-4 pb-8 border-t mt-6"> {/* Added margin-top */}
          <h2 className="text-2xl font-semibold mb-6 text-orange-600">
            Medium-Risk Pending ({mediumRisk.length})
          </h2>
          <div className="space-y-4">
            {mediumRisk.map((transaction) => (
              <TransactionCard
                key={transaction.id}
                transaction={transaction}
                onClick={() => navigate(`/approve/${transaction.id}`)}
                isMentorView={true}
              />
            ))}
          </div>
        </div>
      )}

      {/* === LOW-RISK (GREEN) === */}
      {lowRisk.length > 0 && (
        <div className="max-w-3xl mx-auto px-4 pt-4 pb-8 border-t mt-6"> {/* Added margin-top */}
          <h2 className="text-2xl font-semibold mb-6 text-green-600">
            Low-Risk Pending ({lowRisk.length})
          </h2>
          <div className="space-y-4">
            {lowRisk.map((transaction) => (
              <TransactionCard
                key={transaction.id}
                transaction={transaction}
                onClick={() => navigate(`/approve/${transaction.id}`)}
                isMentorView={true}
              />
            ))}
          </div>
        </div>
      )}

      {/* === NO PENDING TRANSACTIONS === */}
      {highRiskAlerts.length === 0 && mediumRisk.length === 0 && lowRisk.length === 0 && (
        <div className="max-w-3xl mx-auto px-4 py-8 mt-6"> {/* Added margin-top */}
          <Card className="p-12 text-center">
            <Shield className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
            <p className="text-2xl text-muted-foreground mb-2">All clear!</p>
            <p className="text-lg text-muted-foreground">
              There are no pending transactions to review.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}