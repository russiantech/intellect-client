import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usersApi } from '@/services/api';
import { PageTitle, Spinner, Empty, Avatar } from '@/components/shared/index';
import EnrollmentTracker from '@/components/enrollments/EnrollmentTracker';

/** Admin view of one learner's course and path enrollments (route: /admin/users/:id/enrollments). */
export default function AdminUserEnrollments() {
  const { id } = useParams<{ id: string }>();
  const uid = Number(id);
  const [u, setU] = useState<any>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setU(null); setMissing(false);
    usersApi.getUser(uid).then(r => setU(r.data)).catch(() => setMissing(true));
  }, [uid]);

  if (missing || !uid) return <Empty icon="bi-person-x" title="User not found" subtitle="This account does not exist or was removed." />;
  if (!u) return <Spinner />;

  return (
    <div className="fade-in">
      <PageTitle title="User enrollments" subtitle="Courses and learning paths this person is enrolled in"
        crumbs={[{ label: 'Users', href: '/admin/users' }, { label: u.name || u.username }]} />
      <div className="card p-3 mb-3 d-flex flex-row align-items-center gap-3 flex-wrap">
        <Avatar image={u.image} name={u.name} size={48} />
        <div className="flex-1">
          <div className="fw-600">{u.name || u.username}</div>
          <div className="text-muted" style={{ fontSize: '0.8rem' }}>{u.email}</div>
        </div>
        <Link to={`/admin/users/${u.id}/edit`} className="btn btn-sm btn-outline-secondary"><i className="bi bi-pencil me-1" />Edit user</Link>
        <Link to="/admin/enrollments" className="btn btn-sm btn-outline-primary">All enrollments</Link>
      </div>
      <EnrollmentTracker scope="admin" userId={uid} />
    </div>
  );
}
