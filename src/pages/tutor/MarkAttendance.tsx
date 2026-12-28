import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attendanceApi } from '@/services/api';
import { Spinner, PageTitle, Avatar } from '@/components/shared/index';

export default function MarkAttendancePage() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const [schedule, setSchedule] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!scheduleId) return;
    attendanceApi.roster(Number(scheduleId)).then(res => {
      setSchedule(res.data.schedule);
      const studs = res.data.students || [];
      setStudents(studs);
      const defaults: Record<number, boolean> = {};
      // Pre-fill from anything already saved so re-opening the page shows the truth.
      studs.forEach((s: any) => { defaults[s.id] = s.status === 'present' || s.status === 'late'; });
      setAttendance(defaults);
    }).catch((e: any) => toast.error(e.response?.status === 403 ? 'You are not allowed to mark this session' : 'Could not load the class list'))
      .finally(() => setLoading(false));
  }, [scheduleId]);

  const toggleAll = (present: boolean) => {
    const updated: Record<number, boolean> = {};
    students.forEach(s => { updated[s.id] = present; });
    setAttendance(updated);
  };

  const handleSave = async () => {
    if (!scheduleId) return;
    setSaving(true);
    try {
      const records = students.map(s => ({ user_id: s.id, status: attendance[s.id] ? 'present' : 'absent' }));
      await attendanceApi.markAttendance(Number(scheduleId), records);
      const present = records.filter(r => r.status === 'present').length;
      toast.success(`Attendance saved: ${present} present, ${records.length - present} absent`);
    } catch (e: any) {
      const d = e.response?.data?.detail;
      toast.error(typeof d === 'string' ? d : 'Failed to save attendance');
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner />;

  const presentCount = Object.values(attendance).filter(Boolean).length;
  const absentCount = students.length - presentCount;

  return (
    <div className="fade-in">
      <PageTitle
        title="Mark Attendance"
        subtitle={schedule ? `${schedule.title} — ${new Date(schedule.start_time).toLocaleString()}` : `Schedule #${scheduleId}`}
        crumbs={[{ label: 'Tutor' }, { label: 'Schedules', href: '/tutor/schedules' }, { label: 'Attendance' }]}
      />

      {/* Summary bar */}
      <div className="row g-3 mb-4">
        <div className="col-4">
          <div className="card p-3 text-center">
            <div className="fw-700 fs-3">{students.length}</div>
            <div className="text-muted small">Total Students</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card p-3 text-center">
            <div className="fw-700 fs-3 text-success">{presentCount}</div>
            <div className="text-muted small">Present</div>
          </div>
        </div>
        <div className="col-4">
          <div className="card p-3 text-center">
            <div className="fw-700 fs-3 text-danger">{absentCount}</div>
            <div className="text-muted small">Absent</div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="d-flex gap-2 mb-3 flex-wrap">
        <button className="btn btn-sm btn-success btn-icon-start" onClick={() => toggleAll(true)}>
          <i className="bi bi-check-all" /> Mark All Present
        </button>
        <button className="btn btn-sm btn-outline-secondary btn-icon-start" onClick={() => toggleAll(false)}>
          <i className="bi bi-x" /> Mark All Absent
        </button>
      </div>

      {/* Student list */}
      <div className="card overflow-hidden mb-4">
        <div className="table-responsive">
          <table className="table mb-0">
            <thead>
              <tr>
                <th>Student</th>
                <th>Username</th>
                <th style={{ width: 120 }}>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {students.length === 0 ? (
                <tr><td colSpan={3} className="text-center text-muted py-4">No one is in this session's audience yet.</td></tr>
              ) : students.map(student => (
                <tr key={student.id}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <Avatar image={undefined} name={student.name || student.username} size={32} />
                      <span className="fw-600" style={{ fontSize: '0.875rem' }}>{student.name || student.username}</span>
                    </div>
                  </td>
                  <td className="text-muted" style={{ fontSize: '0.8rem' }}>@{student.username}</td>
                  <td>
                    <div className="d-flex gap-2">
                      <button
                        className={`btn btn-sm fw-600 ${attendance[student.id] ? 'btn-success' : 'btn-outline-secondary'}`}
                        style={{ minWidth: 44 }}
                        onClick={() => setAttendance(prev => ({ ...prev, [student.id]: true }))}
                      >
                        <i className="bi bi-check" />
                      </button>
                      <button
                        className={`btn btn-sm fw-600 ${!attendance[student.id] ? 'btn-danger' : 'btn-outline-secondary'}`}
                        style={{ minWidth: 44 }}
                        onClick={() => setAttendance(prev => ({ ...prev, [student.id]: false }))}
                      >
                        <i className="bi bi-x" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Save */}
      <div className="d-flex gap-3">
        <Link to="/tutor/schedules" className="btn btn-outline-secondary">Cancel</Link>
        <button className="btn btn-primary fw-600 btn-icon-start" onClick={handleSave} disabled={saving || students.length === 0}>
          {saving ? <><span className="spinner-border spinner-border-sm me-2" />Saving…</> : <><i className="bi bi-check-circle" /> Save Attendance</>}
        </button>
      </div>
    </div>
  );
}
