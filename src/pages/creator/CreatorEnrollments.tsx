import { PageTitle } from '@/components/shared/index';
import EnrollmentTracker from '@/components/enrollments/EnrollmentTracker';

/** Creators and tutors track who enrolled in their courses and paths, and how. */
export default function CreatorEnrollments() {
  return (
    <div className="fade-in">
      <PageTitle title="Enrollments" subtitle="See who enrolled in your courses and paths, and who chose instructor-led support" />
      <EnrollmentTracker scope="creator" />
    </div>
  );
}
