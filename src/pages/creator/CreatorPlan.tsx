import { loadPaystackSDK } from '@/hooks/useEnrollmentPayment';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { creatorApi } from '@/services/api';
import { Spinner, PageTitle } from '@/components/shared/index';
import { money, guessCurrency } from '@/utils/money';
import { apiError } from '@/utils/apiError';

const FEATURE_LABEL: Record<string, string> = {
  issue_certificates: 'Issue certificates',
  live_sessions: 'Host live sessions inside Intellect',
  learning_paths: 'Create learning paths',
};

const offered = (catalog: any[] = []) => ['NGN', 'USD'].filter(cur => catalog.some(c => Object.values(c.prices_by_currency?.[cur] || {}).some((v: any) => v > 0)));

export default function CreatorPlan() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [currency, setCurrency] = useState('NGN');
  const [busy, setBusy] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const verified = useRef(false);
  const initCur = useRef(false);

  const load = () => creatorApi.plan().then(r => { setData(r.data); setCurrency(c => (c === 'NGN' && !initCur.current) ? (initCur.current = true, guessCurrency(offered(r.data.catalog))) : c); }).catch(() => toast.error('Could not load your plan'));

  useEffect(() => {
    // Returning from Paystack: confirm the payment and activate automatically.
    const ref = params.get('reference') || params.get('trxref');
    if (ref && !verified.current) {
      verified.current = true;
      setVerifying(true);
      creatorApi.planVerify(ref)
        .then(r => {
          if (r.data?.paid) toast.success('Payment received — your plan is active');
          else toast.error('Payment was not completed');
          setData((d: any) => ({ ...(d || {}), ...r.data.plan }));
        })
        .catch(e => toast.error(apiError(e, 'Could not confirm the payment. If you were charged it will activate shortly.')))
        .finally(() => { setVerifying(false); setParams({}, { replace: true }); load(); });
    } else load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Confirm a finished payment with the server and refresh the plan (shared by the popup and the redirect fallback).
  const confirm = async (reference: string) => {
    setVerifying(true);
    try {
      const r = await creatorApi.planVerify(reference);
      if (r.data?.paid) toast.success('Payment received — your plan is active');
      else toast.error('Payment was not completed');
      setData((d: any) => ({ ...(d || {}), ...r.data.plan }));
    } catch (e) { toast.error(apiError(e, 'Could not confirm the payment. If you were charged it will activate shortly.')); }
    finally { setVerifying(false); load(); }
  };

  // In-app checkout (Paystack inline popup) exactly like course enrolment; redirect only if the SDK is unavailable.
  const subscribe = async (plan: string) => {
    setBusy(plan);
    try {
      const r = await creatorApi.planCheckout({ plan, period, currency });
      const { access_code, authorization_url, reference } = r.data || {};
      const sdkOk = await loadPaystackSDK();
      const Pop = (window as any).PaystackPop;
      if (access_code && sdkOk && Pop) {
        new Pop().checkout({
          accessCode: access_code,
          onSuccess: (tx: any) => confirm(tx?.reference || tx?.trxref || reference),
          onCancel: () => toast('Payment cancelled.', { icon: 'ℹ️' }),
          onError: (err: any) => toast.error(err?.message || 'Payment failed. Please try again.'),
        });
      } else if (authorization_url) window.location.href = authorization_url;
      else toast.error('Could not start checkout');
    } catch (e: any) { toast.error(apiError(e, 'Could not start checkout')); }
    finally { setBusy(null); }
  };

  if (!data) return <Spinner />;
  const current = data.plan as string;
  const catalog: any[] = data.catalog || [];
  const currencies = offered(catalog);
  const exp = data.expires_at ? new Date(data.expires_at) : null;

  return (
    <div className="fade-in">
      <PageTitle title="Creator plan" subtitle="Unlock live sessions and learning paths. Activates instantly after payment." />
      {verifying && <div className="alert alert-info py-2">Confirming your payment…</div>}

      <div className="card p-3 p-md-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <div className="text-muted small">Current plan</div>
            <div className="fs-4 fw-700 text-capitalize">{current}</div>
            {data.is_admin ? <div className="text-muted small">Administrators have every feature.</div>
              : exp && current !== 'free' ? <div className="text-muted small">Active until {exp.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</div> : null}
          </div>
          <div className="d-flex gap-2 flex-wrap">
          {currencies.length > 1 && <select className="form-select form-select-sm" style={{ width: 'auto' }} value={currency} onChange={e => setCurrency(e.target.value)} aria-label="Currency">
            {currencies.map(c => <option key={c} value={c}>{c}</option>)}</select>}
          <div className="btn-group" role="group" aria-label="Billing period">
            <button className={`btn btn-sm ${period === 'monthly' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setPeriod('monthly')}>Monthly</button>
            <button className={`btn btn-sm ${period === 'yearly' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setPeriod('yearly')}>Yearly</button>
          </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        {catalog.map(c => {
          const price = c.prices_by_currency?.[currency]?.[period] ?? c.prices?.[period] ?? 0;
          const isCurrent = current === c.plan;
          return (
            <div className="col-md-6" key={c.plan}>
              <div className={`card h-100 p-3 p-md-4 ${isCurrent ? 'border-primary' : ''}`}>
                <div className="d-flex justify-content-between align-items-start">
                  <h5 className="fw-700 mb-1">{c.label}</h5>
                  {isCurrent && <span className="badge bg-primary">Current</span>}
                </div>
                <p className="text-muted small">{c.blurb}</p>
                <div className="mb-3"><span className="fs-3 fw-700">{price > 0 ? money(price, currency) : '—'}</span>{price > 0 && <span className="text-muted small"> / {period === 'monthly' ? 'month' : 'year'}</span>}</div>
                <ul className="list-unstyled small mb-4">
                  {(c.features as string[]).map(f => <li key={f} className="mb-1"><i className="bi bi-check2-circle text-success me-2" />{FEATURE_LABEL[f] || f}</li>)}
                </ul>
                <button className="btn btn-primary mt-auto" disabled={!!busy || price <= 0 || data.is_admin} onClick={() => subscribe(c.plan)}>
                  {busy === c.plan ? 'Redirecting…' : price <= 0 ? 'Not available' : isCurrent ? 'Renew / extend' : current !== 'free' && c.plan === 'pro' ? 'Switch to Pro' : 'Subscribe'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-muted small mt-3">Payments are processed securely by Paystack. Renewing the same plan adds time to your current period.</p>
    </div>
  );
}
