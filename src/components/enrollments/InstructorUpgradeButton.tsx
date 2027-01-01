import { useState } from 'react';
import toast from 'react-hot-toast';
import { paymentsApi } from '@/services/api';
import { apiError } from '@/utils/apiError';
import { ModeBadge } from './ModeBadges';

interface Props {
  courseId?: number;
  pathId?: number;
  mode?: string;
  fee?: number;
  onUpgraded?: () => void;
  className?: string;
}

/** Shows the learning mode; offers to add instructor-led support later when the owner offers it. */
export default function InstructorUpgradeButton({ courseId, pathId, mode, fee = 0, onUpgraded, className = '' }: Props) {
  const [busy, setBusy] = useState(false);
  if (mode === 'instructor_led') return <ModeBadge mode={mode} />;
  if (!(fee > 0)) return null;

  const start = async () => {
    setBusy(true);
    try {
      const res: any = await paymentsApi.upgradeInstructorLed({
        course_id: courseId, path_id: pathId,
        callback_url: `${window.location.origin}/payment/callback`,
      });
      const d = res?.data?.data || res?.data;
      const Pop = (window as any).PaystackPop;
      if (!d?.access_code || !Pop) {
        if (d?.authorization_url) { window.location.href = d.authorization_url; return; }
        toast.error('Could not start the payment. Please try again.');
        return;
      }
      new Pop().checkout({
        accessCode: d.access_code,
        onSuccess: async (t: any) => {
          try {
            await paymentsApi.verify(t?.reference || t?.trxref || d.tx_ref);
            toast.success('Instructor-led support added. Your instructor has been notified.');
            onUpgraded?.();
          } catch (e) { toast.error(apiError(e, 'Payment made but verification failed. It will sync shortly.')); }
          finally { setBusy(false); }
        },
        onCancel: () => setBusy(false),
      });
    } catch (e) {
      toast.error(apiError(e, 'Could not start the upgrade'));
      setBusy(false);
    }
  };

  return (
    <button className={`btn btn-sm btn-outline-warning ${className}`} onClick={start} disabled={busy}
      title="Get scheduled sessions and direct support from the instructor">
      <i className="bi bi-person-video3 me-1" />
      {busy ? 'Starting…' : `Add instructor-led · ₦${Number(fee).toLocaleString()}`}
    </button>
  );
}
