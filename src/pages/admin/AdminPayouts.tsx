import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { payoutsApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';

const naira = (n: number) => `₦${(n || 0).toLocaleString('en-NG')}`;
const errMsg = (e: any, fb: string) => { const d = e.response?.data?.detail; return typeof d === 'string' ? d : fb; };
type Tab = 'payouts' | 'refunds' | 'rules';

const FIELDS: { key: string; label: string; hint: string; step?: number }[] = [
  { key: 'default_refund_days', label: 'Default refund period (days)', hint: 'Used when a creator has not set one. Earnings clear after it ends.' },
  { key: 'min_amount', label: 'Minimum withdrawal (₦)', hint: 'Also the balance at which auto-payout triggers.' },
  { key: 'bank_cooldown_hours', label: 'Bank-change cooldown (hours)', hint: 'Withdrawals pause this long after bank details change.' },
  { key: 'max_refund_rate', label: 'Refund-rate review threshold (0–1)', hint: 'Payouts are held for review above this (e.g. 0.03 = 3%).', step: 0.01 },
  { key: 'new_creator_days', label: 'New-account window (days)', hint: 'Accounts younger than this get the limit below.' },
  { key: 'new_creator_limit', label: 'New-account withdrawal limit (₦)', hint: 'Larger requests from new accounts are held for review.' },
  { key: 'auto_payouts_interval_minutes', label: 'Auto-payout interval (minutes)', hint: 'How often the automatic run happens (min 15).' },
  { key: 'plan_pro_monthly', label: 'Pro plan — monthly (₦)', hint: 'Creator plan price. 0 = not on sale.' },
  { key: 'plan_pro_yearly', label: 'Pro plan — yearly (₦)', hint: '0 = not on sale.' },
  { key: 'plan_organisation_monthly', label: 'Organisation plan — monthly (₦)', hint: '0 = not on sale.' },
  { key: 'plan_organisation_yearly', label: 'Organisation plan — yearly (₦)', hint: '0 = not on sale.' },
  { key: 'plan_pro_monthly_usd', label: 'Pro plan — monthly ($)', hint: 'US-dollar price for international creators. 0 = not offered in USD.' },
  { key: 'plan_pro_yearly_usd', label: 'Pro plan — yearly ($)', hint: '0 = not offered in USD.' },
  { key: 'plan_organisation_monthly_usd', label: 'Organisation plan — monthly ($)', hint: '0 = not offered in USD.' },
  { key: 'plan_organisation_yearly_usd', label: 'Organisation plan — yearly ($)', hint: '0 = not offered in USD.' },
];

export default function AdminPayouts() {
  const [tab, setTab] = useState<Tab>('payouts');
  const [rows, setRows] = useState<any[]>([]);
  const [pays, setPays] = useState<any[]>([]);
  const [cfg, setCfg] = useState<any>(null);
  const [status, setStatus] = useState('held');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    const req = tab === 'payouts' ? payoutsApi.adminList(status || undefined).then(r => setRows(r.data || []))
      : tab === 'refunds' ? payoutsApi.adminPayments().then(r => setPays(r.data || []))
      : payoutsApi.adminSettings().then(r => setCfg(r.data));
    req.catch(() => toast.error('Failed to load')).finally(() => setLoading(false));
  };
  useEffect(load, [tab, status]);
  const act = async (fn: () => Promise<any>, ok: string) => { try { await fn(); toast.success(ok); load(); } catch (e: any) { toast.error(errMsg(e, 'Failed')); } };

  const refund = (p: any) => {
    const gateway = window.confirm(`Refund ${naira(p.amount)} for "${p.item}"?\n\nOK = also return the money to the buyer through Paystack.\nCancel = next, mark as refunded in Intellect only.`);
    const proceed = gateway || window.confirm('Mark as refunded in Intellect only (no money sent back)?');
    if (!proceed) return;
    const reason = window.prompt('Reason (optional)') || undefined;
    act(() => payoutsApi.adminRefund(p.id, { reason, gateway_refund: gateway, force: !p.within_window }), 'Refund recorded');
  };
  const saveRules = async () => {
    setBusy(true);
    try { const r = await payoutsApi.adminSaveSettings(Object.fromEntries(Object.entries(cfg).filter(([, v]) => v !== ''))); setCfg(r.data); toast.success('Payout rules saved'); }
    catch (e: any) { toast.error(errMsg(e, 'Could not save')); } finally { setBusy(false); }
  };

  return (
    <div className="fade-in">
      <PageTitle title="Payouts" subtitle="Withdrawals, refunds and payout rules" />
      <ul className="nav nav-pills mb-3 flex-wrap gap-1">
        {([['payouts', 'Withdrawals'], ['refunds', 'Refunds'], ['rules', 'Rules & auto-payout']] as [Tab, string][]).map(([k, l]) => (
          <li className="nav-item" key={k}><button className={`nav-link ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button></li>))}
      </ul>

      {loading ? <Spinner /> : tab === 'payouts' ? (<>
        <div className="d-flex gap-2 mb-3 flex-wrap">
          <select className="form-select" style={{ maxWidth: 200 }} value={status} onChange={e => setStatus(e.target.value)}>
            <option value="held">Needs review</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="rejected">Rejected</option><option value="">All</option></select>
          <button className="btn btn-outline-primary" onClick={() => act(() => payoutsApi.adminRunAuto(), 'Auto-payout run finished')}>Run auto-payouts now</button>
        </div>
        {rows.length === 0 ? <Empty icon="bi-cash-stack" title="Nothing here" /> : (
          <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0" style={{ fontSize: '0.85rem' }}>
            <thead><tr><th>Creator</th><th>Amount</th><th>Bank</th><th>Refund rate</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map(p => (
              <tr key={p.id}><td>{p.user.name || p.user.username}</td><td>{naira(p.amount)}</td><td className="text-muted">{p.bank}</td>
                <td>{(p.refund_rate * 100).toFixed(1)}%</td>
                <td>{p.status}{p.hold_reason && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{p.hold_reason}</div>}</td>
                <td className="text-end text-nowrap">
                  {p.status === 'held' && <>
                    <button className="btn btn-sm btn-primary me-1" onClick={() => act(() => payoutsApi.adminApprove(p.id), 'Approved and sent')}>Approve</button>
                    <button className="btn btn-sm btn-outline-danger me-1" onClick={() => act(() => payoutsApi.adminReject(p.id, 'Rejected after review'), 'Rejected')}>Reject</button></>}
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => act(() => payoutsApi.adminFreeze(p.user.id, true, 'Under review'), 'Account paused')}>Pause account</button>
                </td></tr>))}</tbody></table></div></div>)}
      </>) : tab === 'refunds' ? (
        pays.length === 0 ? <Empty icon="bi-receipt" title="No sales yet" /> : (
          <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0" style={{ fontSize: '0.85rem' }}>
            <thead><tr><th>Date</th><th>Buyer</th><th>Item</th><th>Amount</th><th>Refund period</th><th /></tr></thead>
            <tbody>{pays.map(p => (
              <tr key={p.id}><td>{new Date(p.created_at).toLocaleDateString('en-NG')}</td><td>{p.buyer.name || p.buyer.username}</td>
                <td className="text-truncate" style={{ maxWidth: 220 }}>{p.item}</td><td>{naira(p.amount)}</td>
                <td>{p.within_window ? <span className="badge bg-success">open until {new Date(p.refundable_until).toLocaleDateString('en-NG')}</span> : <span className="badge bg-secondary">ended</span>}</td>
                <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => refund(p)}>{p.within_window ? 'Refund' : 'Refund (override)'}</button></td></tr>))}</tbody></table></div></div>)
      ) : cfg && (
        <div className="card p-3 p-md-4" style={{ maxWidth: 760 }}>
          <div className="form-check form-switch mb-3">
            <input id="autoOn" className="form-check-input" type="checkbox" checked={!!cfg.auto_payouts_enabled} onChange={e => setCfg((c: any) => ({ ...c, auto_payouts_enabled: e.target.checked }))} />
            <label htmlFor="autoOn" className="form-check-label fw-600">Automatic payouts enabled</label>
            <div className="text-muted small">Creators who opted in are paid when their cleared balance reaches the minimum. Held-for-review rules still apply.</div>
          </div>
          <div className="row g-3">
            {FIELDS.map(f => (
              <div className="col-md-6" key={f.key}><label className="form-label small fw-600 mb-1">{f.label}</label>
                <input type="number" className="form-control" step={f.step ?? 1} min={0} value={cfg[f.key] ?? ''} onChange={e => setCfg((c: any) => ({ ...c, [f.key]: e.target.value === '' ? '' : Number(e.target.value) }))} />
                <div className="form-text">{f.hint}</div></div>))}
          </div>
          <div className="mt-3"><button className="btn btn-primary" disabled={busy} onClick={saveRules}>{busy ? 'Saving…' : 'Save rules'}</button></div>
        </div>
      )}
    </div>
  );
}
