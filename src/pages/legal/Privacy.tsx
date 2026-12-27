import { Link } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import LegalLayout, { type LegalSection } from './LegalLayout';

const sections: LegalSection[] = [
  { id: 'scope', title: 'Who we are and scope', body: <p>This policy explains how Intellect collects, uses, shares and protects personal data when you use our website, apps and services. It is written to align with the Nigeria Data Protection Act 2023 and, where they apply to you, similar laws elsewhere.</p> },
  { id: 'collect', title: 'Data we collect', body: <ul><li><b>Account data:</b> name, username, email, password (stored hashed), and sign-in data from providers such as Google if you choose them.</li><li><b>Profile data you choose to add:</b> photo, bio, education, skills, projects, social links, location.</li><li><b>Learning data:</b> enrolments, progress, quiz and project submissions, attendance, certificates and AI-assistant conversations.</li><li><b>Payment data:</b> transaction references and status from our payment processor. We do not store full card numbers.</li><li><b>Technical data:</b> IP address, device and browser type, and logs used for security and performance.</li></ul> },
  { id: 'use', title: 'How we use data', body: <ul><li>To provide the service: authentication, course delivery, grading, certificates, live sessions and support.</li><li>To process payments and prevent fraud and abuse.</li><li>To send service emails such as verification codes, receipts and course updates.</li><li>To improve reliability, performance and content quality.</li><li>To meet legal obligations.</li></ul> },
  { id: 'basis', title: 'Legal bases', body: <p>We rely on performance of our contract with you, our legitimate interests in running and securing the platform, compliance with legal obligations, and your consent where required (for example optional marketing emails), which you can withdraw at any time.</p> },
  { id: 'public', title: 'What is public', body: <p>Creator and instructor profiles are public so that learners can evaluate who teaches them: display name, username, photo, headline, bio, expertise and published courses, plus any projects and links you choose to add. Do not add information to your profile that you do not want to be public. You can edit or remove it at any time from <Link to="/profile/edit">Edit profile</Link>.</p> },
  { id: 'sharing', title: 'Who we share data with', body: <ul><li><b>Course creators and partners</b> see limited learner data (name, email, progress, submissions) for courses or programmes you enrol in.</li><li><b>Service providers</b> that host, store files, send email, process payments and provide AI features, acting on our instructions.</li><li><b>Authorities</b> where required by law or to protect rights and safety.</li></ul> },
  { id: 'ai', title: 'AI features', body: <p>Messages and submissions you send to the AI assistant or AI grading may be processed by third-party AI providers solely to generate a response. Please do not submit sensitive personal information in these features.</p> },
  { id: 'retention', title: 'Retention', body: <p>We keep data for as long as your account is active and as needed to provide the service, resolve disputes, and meet legal, tax and accounting obligations. Deleted content may persist briefly in backups.</p> },
  { id: 'security', title: 'Security', body: <p>We use encryption in transit, hashed passwords, access controls and monitoring. No system is perfectly secure, so please use a strong, unique password and tell us promptly about any suspected breach.</p> },
  { id: 'rights', title: 'Your rights', body: <p>Subject to applicable law you may request access to, correction of, deletion of or a portable copy of your data, object to or restrict certain processing, and withdraw consent. You may also complain to the Nigeria Data Protection Commission or your local authority.</p> },
  { id: 'cookies', title: 'Cookies and local storage', body: <p>We use essential cookies and browser storage to keep you signed in and remember preferences, and basic analytics to understand performance. You can clear or block them in your browser, though parts of the service may stop working.</p> },
  { id: 'children', title: "Children's privacy", body: <p>Intellect is not directed at children under 13, and we do not knowingly collect their data. Learners under the age of majority should use the platform with a parent or guardian's involvement.</p> },
  { id: 'transfers', title: 'International transfers', body: <p>Our providers may process data outside Nigeria. Where they do, we use appropriate safeguards required by law.</p> },
  { id: 'changes', title: 'Changes to this policy', body: <p>We will post updates on this page and notify you of material changes. See also our <Link to="/terms">Terms of Service</Link>.</p> },
];

export default function Privacy() {
  usePageMeta({
    title: 'Privacy Policy',
    description: 'How Intellect collects, uses, shares and protects your personal data, and the rights you have over it.',
    keywords: ['Intellect privacy policy', 'data protection', 'NDPA', 'learning platform privacy'],
  });
  return (
    <LegalLayout
      title="Privacy Policy"
      intro="What we collect, why we collect it, and the control you have over it."
      updated="December 26, 2026"
      sections={sections}
      sibling={{ to: '/terms', label: 'Read our Terms of Service' }}
    />
  );
}
