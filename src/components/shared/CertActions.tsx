import { useState } from 'react';
import toast from 'react-hot-toast';
import { certificatesApi } from '@/services/api';
import { apiError } from '@/utils/apiError';

const fileName = (title: string | undefined, number: string) => {
  const clean = (title || '').replace(/[^\p{L}\p{N}\s.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return clean ? `Certificate - ${clean}.pdf` : `Certificate_${number}.pdf`;
};

/** Download the certificate PDF and share its public verification link. */
export default function CertActions({ id, number, title, size = 'sm', showShare = true }: { id: number; number: string; title?: string; size?: 'sm' | 'md'; showShare?: boolean }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const r = await certificatesApi.pdf(id);
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url; a.download = fileName(title, number); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e: any) { toast.error(apiError(e, 'Could not download this certificate')); } finally { setBusy(false); }
  };
  const share = async () => {
    const link = `${window.location.origin}/verify/${number}`;
    try {
      if (navigator.share) await navigator.share({ title: title ? `My certificate: ${title}` : 'My Intellect certificate', url: link });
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
