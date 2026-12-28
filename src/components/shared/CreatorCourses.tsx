import { useEffect, useState } from 'react';
import { usersApi } from '@/services/api';
import CourseCard from '@/components/shared/CourseCard';

/** Published courses of a creator/instructor (public endpoint; renders nothing when empty). */
export default function CreatorCourses({ username, firstName }: { username: string; firstName?: string }) {
  const [courses, setCourses] = useState<any[] | null>(null);
  useEffect(() => {
    let alive = true;
    usersApi.getPublicCourses(username).then(r => alive && setCourses(r.data.items || [])).catch(() => alive && setCourses([]));
    return () => { alive = false; };
  }, [username]);
  if (!courses || courses.length === 0) return null;
  return (
    <section className="ip-section">
      <h5 className="ip-section-title"><i className="bi bi-journal-richtext" /> Courses{firstName ? ` by ${firstName}` : ''}</h5>
      <div className="row g-3">
        {courses.map(c => <div key={c.id} className="col-12 col-sm-6"><CourseCard course={c} /></div>)}
      </div>
    </section>
  );
}
