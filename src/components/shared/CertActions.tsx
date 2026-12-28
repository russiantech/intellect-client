import { useState } from 'react';
import toast from 'react-hot-toast';
import { certificatesApi } from '@/services/api';

/** Download the certificate PDF and share its public verification link. */
export default function CertActions({ id, number, size = 'sm', showShare = true }: { id: number; number: string; size?: 'sm' | 'md'; showShare?: boolean }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const r = await certificatesApi.pdf(id);
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = `Certificate_${number}.pdf`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Could not download this certificate'); } finally { setBusy(false); }
  };
  const share = async () => {
    const link = `${window.location.origin}/verify/${number}`;
    try {
      if (navigator.share) await navigator.share({ title: 'My Intellect certificate', url: link });
      else { await navigator.clipboard.writeText(link); toast.success('Verification link copied'); }
    } catch { /* user cancelled */ }
  };
  const cls = size === 'sm' ? 'btn-sm' : '';
  return (
    <div className="d-flex gap-2 flex-wrap justify-content-center">
      <button type="button" className={`btn ${cls} btn-primary`} disabled={busy} onClick={download}><i className="bi bi-download me-1" />{busy ? '…' : 'Download'}</button>
      {showShare && <button type="button" className={`btn ${cls} btn-outline-secondary`} onClick={share}><i className="bi bi-share me-1" />Share</button>}
    </div>
  );
}
