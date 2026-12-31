import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { payoutsApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';
import BankSelect from '@/components/shared/BankSelect';
import { EarningsPanel } from './CreatorPages';

const naira = (n: number) => `₦${(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
const errMsg = (e: any, fb: string) => { const d = e.response?.data?.detail; return typeof d === 'string' ? d : fb; };
const badge: Record<string, string> = { paid: 'bg-success', processing: 'bg-info text-dark', held: 'bg-warning text-dark', awaiting_manual: 'bg-info text-dark', manual_processing: 'bg-info text-dark', failed: 'bg-danger', rejected: 'bg-danger' };

export default function CreatorPayouts() {
  const [data, setData] = useState<any>(null);
  const [banks, setBanks] = useState<any[]>([]);
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'sales' ? 'sales' : 'payouts';
  const setTab = (t: string) => setSp(t === 'sales' ? { tab: 'sales' } : {}, { replace: true });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ bank_code: '', account_number: '' });
  const [resolved, setResolved] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => payoutsApi.summary().then(r => { setData(r.data); setEditing(!r.data.account); })
    .catch(() => toast.error('Could not load payouts')).finally(() => setLoading(false));
  useEffect(() => { load(); payoutsApi.banks().then(r => setBanks(r.data || [])).catch(() => {}); }, []);

  const bankName = () => banks.find(b => b.code === form.bank_code)?.name || '';
  const verify = async () => {
    setBusy(true); setResolved('');
    try { const r = await payoutsApi.resolve({ ...form, bank_name: bankName() || 'Bank' }); setResolved(r.data.account_name); }
    catch (e: any) { toast.error(errMsg(e, 'Could not verify this account')); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true);
    try { await payoutsApi.saveAccount({ ...form, bank_name: bankName() }); toast.success('Bank account saved'); setResolved(''); setForm({ bank_code: '', account_number: '' }); load(); }
    catch (e: any) { toast.error(errMsg(e, 'Could not save account')); } finally { setBusy(false); }
  };
  const withdraw = async () => {
    setBusy(true);
    try { const r = await payoutsApi.withdraw(amount ? Number(amount) : undefined);
      toast.success(r.data.status === 'held' ? 'Request received. It needs a quick admin review first' : ['awaiting_manual', 'manual_processing'].includes(r.data.status) ? 'Request received. Our team will pay it out and notify you' : 'Withdrawal started'); setAmount(''); load(); }
    catch (e: any) { toast.error(errMsg(e, 'Withdrawal failed')); } finally { setBusy(false); }
  };
  const toggleAuto = async (v: boolean) => { try { await payoutsApi.setAuto(v); load(); } catch (e: any) { toast.error(errMsg(e, 'Failed')); } };

  if (loading) return <Spinner />;
  if (!data) return null;
  const b = data.balance, a = data.account;
  const stat = (label: string, v: string, hint?: string) => (
    <div className="col-6 col-lg-3"><div className="card p-3 h-100"><div className="text-muted small">{label}</div>
      <div className="fw-700 fs-5">{v}</div>{hint && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{hint}</div>}</div></div>
  );
  return (
    <div className="fade-in">
      <PageTitle title="Earnings & Payouts" subtitle="Your sales, your balance, and your withdrawals in one place" />
      <ul className="nav nav-pills mb-3 gap-1">
        <li className="nav-item"><button className={`nav-link ${tab === 'payouts' ? 'active' : ''}`} onClick={() => setTab('payouts')}>Balance &amp; withdrawals</button></li>
        <li className="nav-item"><button className={`nav-link ${tab === 'sales' ? 'active' : ''}`} onClick={() => setTab('sales')}>Sales</button></li>
      </ul>
      {tab === 'sales' ? <EarningsPanel /> : <>
      <div className="row g-3 mb-4">
        {stat('Available to withdraw', naira(b.available))}
        {stat('Pending clearance', naira(b.pending_clearance), b.next_clearance_at ? `Next release ${new Date(b.next_clearance_at).toLocaleDateString('en-NG')}` : 'Earnings clear after each course’s refund period')}
        {stat('In progress', naira(b.in_progress))}
        {stat('Withdrawn', naira(b.withdrawn))}
      </div>

      <div className="card p-3 p-md-4 mb-4">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
          <div><div className="fw-700">Bank account</div>
            {a && !editing && <div className="text-muted small">{a.bank_name} · {a.account_number_masked} · {a.account_name} {a.is_verified && <i className="bi bi-patch-check-fill text-success ms-1" title="Verified" />}</div>}</div>
          {a && !editing && <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(true)}>Change</button>}
        </div>
        {editing ? (
          <div className="row g-2 align-items-end">
            <div className="col-md-5"><label className="form-label small fw-600">Bank</label>
              <BankSelect banks={banks} value={form.bank_code} onChange={code => { setForm(p => ({ ...p, bank_code: code })); setResolved(''); }} /></div>
            <div className="col-md-4"><label className="form-label small fw-600">Account number</label>
              <input className="form-control" inputMode="numeric" maxLength={10} value={form.account_number} onChange={e => { setForm(p => ({ ...p, account_number: e.target.value.replace(/\D/g, '') })); setResolved(''); }} /></div>
            <div className="col-md-3 d-flex gap-2">
              <button className="btn btn-outline-primary flex-fill" disabled={busy || !form.bank_code || form.account_number.length !== 10} onClick={verify}>Verify</button>
              {a && <button className="btn btn-outline-secondary" onClick={() => setEditing(false)}>Cancel</button>}</div>
            {resolved && <div className="col-12"><div className="alert alert-success py-2 mb-0 d-flex justify-content-between align-items-center flex-wrap gap-2">
              <span><b>{resolved}</b> — is this you?</span><button className="btn btn-sm btn-primary" disabled={busy} onClick={save}>Confirm and save</button></div></div>}
            {a && <div className="col-12 text-muted small">Changing your bank details pauses withdrawals for 48 hours, to protect your earnings.</div>}
          </div>
        ) : a && (
          <div className="form-check form-switch mt-2">
            <input id="auto" className="form-check-input" type="checkbox" checked={a.auto_payout} onChange={e => toggleAuto(e.target.checked)} />
            <label htmlFor="auto" className="form-check-label small">Pay me automatically when my available balance reaches {naira(data.min_amount)}</label>
          </div>
        )}
      </div>

      <div className="card p-3 p-md-4 mb-4">
        <div className="fw-700 mb-2">Withdraw</div>
        {data.can_withdraw_blocker && <div className="alert alert-warning py-2">{data.can_withdraw_blocker}</div>}
        <div className="d-flex gap-2 flex-wrap">
          <input type="number" min={0} className="form-control" style={{ maxWidth: 220 }} placeholder={`All (${naira(b.available)})`} value={amount} onChange={e => setAmount(e.target.value)} />
          <button className="btn btn-primary" disabled={busy || !!data.can_withdraw_blocker || b.available < data.min_amount} onClick={withdraw}>Withdraw</button>
        </div>
        <div className="text-muted small mt-2">Minimum {naira(data.min_amount)}. Set a refund period on each course; earnings from a sale become withdrawable once it ends (default {data.default_refund_days} days).</div>
      </div>

      <div className="fw-700 mb-2">History</div>
      {data.payouts.length === 0 ? <Empty icon="bi-cash-stack" title="No withdrawals yet" /> : (
        <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0" style={{ fontSize: '0.85rem' }}>
          <thead><tr><th>Date</th><th>Amount</th><th>To</th><th>Status</th></tr></thead>
          <tbody>{data.payouts.map((p: any) => (
            <tr key={p.id}><td>{new Date(p.created_at).toLocaleDateString('en-NG')}{p.source === 'auto' && <span className="badge bg-light text-dark ms-1">auto</span>}</td>
              <td>{naira(p.amount)}</td><td className="text-muted">{p.bank}</td>
              <td><span className={`badge ${badge[p.status] || 'bg-secondary'}`}>{({ held: 'in review', awaiting_manual: 'queued for payment', manual_processing: 'being processed' } as Record<string, string>)[p.status] || p.status}</span>
                {p.status === 'paid' && p.channel && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{p.channel.replace(/_/g, ' ')}{p.channel_reference ? ` · ${p.channel_reference}` : ''}</div>}
                {(p.failure_reason || (p.hold_reason && p.disbursement_mode !== 'manual')) && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{p.failure_reason || p.hold_reason}</div>}</td></tr>
          ))}</tbody></table></div></div>
      )}
      </>}
    </div>
  );
}
