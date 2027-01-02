import { useEffect, useState } from 'react';
import api from '@/services/api';
import SimplePager from '@/components/shared/SimplePager';
import toast from 'react-hot-toast';
import { payoutsApi } from '@/services/api';
import { PurchaseBadge } from '@/components/enrollments/ModeBadges';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';

const naira = (n: number) => `₦${(n || 0).toLocaleString('en-NG')}`;
const errMsg = (e: any, fb: string) => { const d = e.response?.data?.detail; return typeof d === 'string' ? d : fb; };
const CHANNELS: [string, string][] = [['bank_transfer', 'Bank transfer'], ['ussd', 'USSD'], ['mobile_money', 'Mobile money'], ['cash', 'Cash'],
  ['cheque', 'Cheque'], ['paystack_dashboard', 'Paystack dashboard'], ['other', 'Other']];
const STATUS_LABEL: Record<string, string> = { awaiting_manual: 'Awaiting disbursement', manual_processing: 'Being processed manually', held: 'Needs review',
  processing: 'Processing', paid: 'Paid', failed: 'Failed', rejected: 'Rejected' };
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
  const [status, setStatus] = useState('');
  const [purchaseType, setPurchaseType] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pg, setPg] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => { setSearch(searchText.trim()); setPg(1); }, 300); return () => clearTimeout(t); }, [searchText]);
  useEffect(() => { setPg(1); }, [tab, status, purchaseType]);
  const [pay, setPay] = useState<any>(null);            // payout open in the manual-disbursement modal
  const [form, setForm] = useState({ channel: 'bank_transfer', reference: '', comment: '' });
  const [events, setEvents] = useState<any[]>([]);
  const openPay = (p: any) => { setPay(p); setForm({ channel: p.channel || 'bank_transfer', reference: '', comment: '' }); setEvents([]);
    payoutsApi.adminEvents(p.id).then(r => setEvents(r.data || [])).catch(() => {}); };
  const closePay = () => setPay(null);
  // One pause/unpause control per creator (in the details modal) instead of one per payout row.
  const toggleFreeze = async (p: any) => {
    const next = !p.account_frozen; setBusy(true);
    try {
      await payoutsApi.adminFreeze(p.user.id, next, next ? 'Under review' : undefined);
      toast.success(next ? 'Payout account paused' : 'Payout account restored');
      setPay((cur: any) => (cur ? { ...cur, account_frozen: next } : cur));
      setRows(rs => rs.map(r => (r.user?.id === p.user.id ? { ...r, account_frozen: next } : r)));
    } catch (e: any) { toast.error(errMsg(e, 'Failed')); } finally { setBusy(false); }
  };
  const run = async (fn: () => Promise<any>, ok: string) => { setBusy(true);
    try { await fn(); toast.success(ok); closePay(); load(); } catch (e: any) { toast.error(errMsg(e, 'Failed')); } finally { setBusy(false); } };

  const load = () => {
    setLoading(true);
    const req = tab === 'payouts' ? payoutsApi.adminList(status || undefined, pg, search).then(r => setRows(r.data || []))
      : tab === 'refunds' ? payoutsApi.adminPayments('successful', pg, purchaseType).then(r => setPays(r.data || []))
      : payoutsApi.adminSettings().then(r => setCfg(r.data));
    req.catch(() => toast.error('Failed to load')).finally(() => setLoading(false));
  };
  useEffect(load, [tab, status, pg, search, purchaseType]);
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
            <option value="manual">Awaiting manual payment</option><option value="held">Needs review</option><option value="processing">Processing</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="rejected">Rejected</option><option value="">All</option></select>
          <button className="btn btn-outline-primary" onClick={() => act(() => payoutsApi.adminRunAuto(), 'Auto-payout run finished')}>Run auto-payouts now</button>
          <button className="btn btn-outline-secondary" onClick={async () => { try { const r = await api.get('/payouts/admin/export.csv', { params: status ? { status } : {}, responseType: 'blob' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = 'payouts.csv'; a.click(); URL.revokeObjectURL(a.href); } catch { toast.error('Export failed'); } }}><i className="bi bi-download me-1" />Export CSV</button>
        </div>
        {tab === 'payouts' && <input className="form-control mb-3" style={{ maxWidth: 340 }} placeholder="Search creator, email or reference…" value={searchText} onChange={e => setSearchText(e.target.value)} />}
        {rows.length === 0 ? <Empty icon="bi-cash-stack" title="Nothing here" /> : (
          <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0" style={{ fontSize: '0.85rem' }}>
            <thead><tr><th>Creator</th><th>Amount</th><th>Bank</th><th>Refund rate</th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map(p => (
              <tr key={p.id}><td>{p.user.name || p.user.username}{p.account_frozen && <span className="badge bg-warning text-dark ms-2" title="This creator's payout account is paused">Paused</span>}</td><td>{naira(p.amount)}</td><td className="text-muted">{p.bank}</td>
                <td>{(p.refund_rate * 100).toFixed(1)}%</td>
                <td>{STATUS_LABEL[p.status] || p.status}{p.channel && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{CHANNELS.find(c => c[0] === p.channel)?.[1] || p.channel}{p.channel_reference ? ` · ${p.channel_reference}` : ''}</div>}{p.hold_reason && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{p.hold_reason}</div>}</td>
                <td className="text-end text-nowrap">
                  {['awaiting_manual', 'manual_processing'].includes(p.status) &&
                    <button className="btn btn-sm btn-primary me-1" onClick={() => openPay(p)}>Process</button>}
                  <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => openPay(p)}>Details</button>
                  {p.status === 'held' && <>
                    <button className="btn btn-sm btn-primary me-1" onClick={() => act(() => payoutsApi.adminApprove(p.id), 'Approved and sent')}>Approve</button>
                    <button className="btn btn-sm btn-outline-danger me-1" onClick={() => act(() => payoutsApi.adminReject(p.id, 'Rejected after review'), 'Rejected')}>Reject</button></>}
                </td></tr>))}</tbody></table></div></div>)}
        <SimplePager page={pg} count={rows.length} perPage={50} onChange={setPg} />
      </>) : tab === 'refunds' ? (<>
        <div className="mb-3"><select className="form-select" style={{ maxWidth: 260 }} value={purchaseType} onChange={e => setPurchaseType(e.target.value)}>
          <option value="">All purchase types</option><option value="enrolment_self_paced">Self-paced only</option><option value="enrolment_instructor_led">Enrolment + instructor-led</option><option value="instructor_led_upgrade">Instructor-led added later</option><option value="unrecorded">Mode not recorded</option></select></div>
        {pays.length === 0 ? <Empty icon="bi-receipt" title="No sales yet" /> : (
          <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0" style={{ fontSize: '0.85rem' }}>
            <thead><tr><th>Date</th><th>Buyer</th><th>Item</th><th>What was paid for</th><th>Amount</th><th>Refund period</th><th /></tr></thead>
            <tbody>{pays.map(p => (
              <tr key={p.id}><td>{new Date(p.created_at).toLocaleDateString('en-NG')}</td><td>{p.buyer.name || p.buyer.username}</td>
                <td className="text-truncate" style={{ maxWidth: 220 }}>{p.item}</td><td><PurchaseBadge type={p.purchase_type} label={p.purchase_label} />{p.instructor_led_amount ? <div className="text-muted" style={{ fontSize: '0.72rem' }}>incl. {naira(p.instructor_led_amount)} instructor-led</div> : null}</td><td>{naira(p.amount)}</td>
                <td>{p.within_window ? <span className="badge bg-success">open until {new Date(p.refundable_until).toLocaleDateString('en-NG')}</span> : <span className="badge bg-secondary">ended</span>}</td>
                <td className="text-end"><button className="btn btn-sm btn-outline-danger" onClick={() => refund(p)}>{p.within_window ? 'Refund' : 'Refund (override)'}</button></td></tr>))}</tbody></table></div></div>)}
        <SimplePager page={pg} count={pays.length} perPage={50} onChange={setPg} />
      </>) : cfg && (
        <div className="card p-3 p-md-4" style={{ maxWidth: 760 }}>
          <div className="mb-3"><label className="form-label small fw-600 mb-1">Disbursement mode</label>
            <select className="form-select" style={{ maxWidth: 320 }} value={cfg.payout_mode || 'auto'} onChange={e => setCfg((c: any) => ({ ...c, payout_mode: e.target.value }))}>
              <option value="auto">Automatic — send through Paystack</option><option value="manual">Manual — every payout is queued for an admin</option></select>
            <div className="form-text">Even in automatic mode, payouts Paystack refuses (e.g. starter business accounts) are queued for manual payment instead of failing.</div></div>
          <div className="form-check form-switch mb-3">
            <input id="courseAuto" className="form-check-input" type="checkbox" checked={!!cfg.course_auto_approve} onChange={e => setCfg((c: any) => ({ ...c, course_auto_approve: e.target.checked }))} />
            <label htmlFor="courseAuto" className="form-check-label fw-600">Auto-approve courses that pass review</label>
            <div className="text-muted small">When on, a submitted course that the review agent finds complete is published automatically. Courses with blocking issues always wait for an admin.</div>
          </div>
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
      {pay && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }} onClick={closePay}>
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={e => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header"><h5 className="modal-title">Payout #{pay.id} · {naira(pay.amount)}</h5><button className="btn-close" onClick={closePay} /></div>
              <div className="modal-body" style={{ fontSize: '0.88rem' }}>
                <div className="mb-3"><div className="fw-600">{pay.user.name || pay.user.username}</div>
                  <div className="text-muted">{pay.user.email}</div>
                  <div className="d-flex align-items-center gap-2 mt-2">
                    {pay.account_frozen && <span className="badge bg-warning text-dark">Payout account paused</span>}
                    <button className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => toggleFreeze(pay)}>
                      {pay.account_frozen ? 'Unpause account' : 'Pause account'}</button>
                  </div>
                  {pay.bank_details && <div className="mt-2 p-2 rounded" style={{ background: 'var(--hover-bg)' }}>
                    <div>{pay.bank_details.bank_name}</div><div className="fw-600">{pay.bank_details.account_number}</div><div>{pay.bank_details.account_name}</div></div>}
                  <div className="mt-2">Status: <b>{STATUS_LABEL[pay.status] || pay.status}</b></div>
                  {pay.hold_reason && <div className="text-muted">{pay.hold_reason}</div>}</div>
                {['awaiting_manual', 'manual_processing'].includes(pay.status) && (<>
                  <div className="fw-600 mb-2">Have you made this payment?</div>
                  <label className="form-label small mb-1">Payment channel</label>
                  <select className="form-select mb-2" value={form.channel} onChange={e => setForm(f => ({ ...f, channel: e.target.value }))}>
                    {CHANNELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <label className="form-label small mb-1">Transaction reference <span className="text-muted">(optional — generated if empty)</span></label>
                  <input className="form-control mb-2" value={form.reference} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} />
                  <label className="form-label small mb-1">Comment <span className="text-muted">(optional — generated if empty)</span></label>
                  <textarea className="form-control" rows={2} value={form.comment} onChange={e => setForm(f => ({ ...f, comment: e.target.value }))} /></>)}
                {pay.status === 'paid' && pay.channel && <div className="mb-2">Paid via <b>{CHANNELS.find(c => c[0] === pay.channel)?.[1] || pay.channel}</b>{pay.channel_reference && <> · ref <b>{pay.channel_reference}</b></>}
                  {pay.admin_comment && <div className="text-muted">{pay.admin_comment}</div>}</div>}
                {events.length > 0 && <div className="mt-3"><div className="fw-600 mb-1">Audit trail</div>
                  {events.map(e => <div key={e.id} className="text-muted" style={{ fontSize: '0.78rem' }}>{new Date(e.created_at).toLocaleString('en-NG')} · {e.action.replace(/_/g, ' ')}{e.actor ? ` · ${e.actor}` : ''}{e.channel ? ` · ${e.channel}` : ''}{e.comment ? ` — ${e.comment}` : ''}</div>)}</div>}
              </div>
              <div className="modal-footer">
                {['awaiting_manual', 'manual_processing'].includes(pay.status) ? (<>
                  <button className="btn btn-outline-danger me-auto" disabled={busy} onClick={() => { const r = window.prompt('Why could the payment not be made? (optional)') ; if (r !== null) run(() => payoutsApi.adminManualFail(pay.id, r || undefined), 'Marked as failed — funds returned to the creator'); }}>Not paid</button>
                  {pay.status === 'awaiting_manual' && <button className="btn btn-outline-secondary" disabled={busy} onClick={() => run(() => payoutsApi.adminManualStart(pay.id), 'Marked as in progress')}>Start processing</button>}
                  <button className="btn btn-primary" disabled={busy} onClick={() => run(() => payoutsApi.adminManualConfirm(pay.id, { channel: form.channel, reference: form.reference || undefined, comment: form.comment || undefined }), 'Payment recorded')}>Yes, payment made</button></>
                ) : <button className="btn btn-secondary" onClick={closePay}>Close</button>}
              </div>
            </div>
          </div>
        </div>)}
    </div>
  );
}
