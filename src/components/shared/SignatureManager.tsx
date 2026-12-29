import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { signatureApi } from '@/services/api';
import { apiError } from '@/utils/apiError';


/** Upload / replace / remove the signature printed on certificates. Admins also set their signing title. */
export default function SignatureManager({ admin = false }: { admin?: boolean }) {
  const [state, setState] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    signatureApi.me().then(r => { setState(r.data); setTitle(r.data.platform?.title || ''); }).catch(() => {});
  }, []);

  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { const r = await signatureApi.upload(f); setState(r.data); toast.success('Signature saved'); }
    catch (e: any) { toast.error(apiError(e, 'Could not save signature')); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  const remove = async () => {
    setBusy(true);
    try { const r = await signatureApi.remove(); setState(r.data); toast.success('Signature removed'); }
    catch (e: any) { toast.error(apiError(e, 'Could not remove signature')); }
    finally { setBusy(false); }
  };
  const saveTitle = async () => {
    setBusy(true);
    try { const r = await signatureApi.platform({ title }); setState(r.data); toast.success('Title saved'); }
    catch (e: any) { toast.error(apiError(e, 'Could not save title')); }
    finally { setBusy(false); }
  };

  if (!state) return null;
  const p = state.platform;
  return (
    <div className="card p-3 p-md-4 mb-4">
      <div className="fw-700 mb-1">{admin ? 'Platform signature' : 'Your signature'}</div>
      <div className="text-muted small mb-3">
        {admin
          ? 'Printed automatically on every certificate as the platform signatory.'
          : 'Printed automatically as instructor signature on certificates for your courses.'}
        {' '}Use dark ink on a plain light background (PNG or JPEG, under 2 MB). The background is removed for you.
      </div>
      <div className="d-flex flex-wrap align-items-center gap-3">
        <div className="border rounded d-flex align-items-center justify-content-center bg-white" style={{ width: 220, height: 80 }}>
          {state.data_url ? <img src={state.data_url} alt="Signature" style={{ maxWidth: '90%', maxHeight: '90%' }} /> : <span className="text-muted small">No signature yet</span>}
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={e => upload(e.target.files?.[0])} />
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => input.current?.click()}>{state.has_signature ? 'Replace' : 'Upload signature'}</button>
          {state.has_signature && <button className="btn btn-outline-danger btn-sm" disabled={busy} onClick={remove}>Remove</button>}
        </div>
      </div>
      {admin && p && (
        <div className="row g-2 mt-3 align-items-end">
          <div className="col-md-5"><label className="form-label small fw-600 mb-1">Title under the signature</label>
            <input className="form-control" maxLength={80} value={title} onChange={e => setTitle(e.target.value)} placeholder="Director" /></div>
          <div className="col-md-3"><button className="btn btn-outline-primary w-100" disabled={busy} onClick={saveTitle}>Save title</button></div>
          <div className="col-12 text-muted small">
            {p.signer_name ? <>Current platform signatory: <b>{p.signer_name}</b>{p.is_signer ? ' (you)' : ''}.</> : 'Upload a signature to become the platform signatory.'}
          </div>
        </div>
      )}
    </div>
  );
}
