import { Link } from 'react-router-dom';
import { usePageMeta } from '@/hooks/usePageMeta';
import LegalLayout, { type LegalSection } from './LegalLayout';

const sections: LegalSection[] = [
  { id: 'acceptance', title: 'Acceptance of these Terms', body: <p>By creating an account or using Intellect you agree to these Terms of Service and our <Link to="/privacy">Privacy Policy</Link>. If you do not agree, please do not use the platform. If you use Intellect on behalf of an organisation, you confirm you are authorised to bind it.</p> },
  { id: 'accounts', title: 'Accounts and eligibility', body: <ul><li>You must provide accurate information and keep your credentials confidential.</li><li>You are responsible for activity under your account; tell us promptly about unauthorised use.</li><li>You must be old enough to form a binding contract in your country, or use Intellect under the supervision of a parent or guardian.</li></ul> },
  { id: 'roles', title: 'Learners, creators and partners', body: <p>Intellect supports learners, tutors, course creators and organisation partners. Creator and partner status may require review and approval. We may suspend or withdraw that status where these Terms or our content standards are breached.</p> },
  { id: 'content', title: 'Courses and licence', body: <p>Enrolling in a course gives you a personal, non-transferable, non-exclusive licence to access it for your own learning for as long as your access is active. You may not copy, resell, redistribute, record, scrape or publicly share course materials unless the creator has expressly permitted it.</p> },
  { id: 'creators', title: 'Creator content and responsibilities', body: <ul><li>You keep ownership of the content you publish, and grant Intellect a licence to host, display, distribute and promote it on the platform.</li><li>You confirm you own or have the rights to everything you upload, and that it is lawful, accurate and not misleading.</li><li>Certificates issued by creators or partners are the responsibility of the issuing party.</li><li>Courses are reviewed before publication, by an administrator or by our automated checks for completeness and accuracy, and may be unpublished if they breach these Terms.</li></ul> },
  { id: 'instructor-led', title: 'Instructor-led courses', body: <ul><li>Where a creator offers instructor-led support on a course and a learner has enrolled in that option, the instructor is responsible for delivering it as described: live sessions, feedback, assessment and reasonable availability.</li><li>Instructors must make sure learners are treated fairly and are not left without the support they paid for. They should agree a flexible schedule with their learners and discuss what works best for them on the platform, using scheduled sessions and messaging so that arrangements are recorded.</li><li>If a session is cancelled or missed, the instructor must offer a reasonable alternative time or a recording. Where an instructor cannot deliver the instructor-led support, we may assign another instructor, require a refund of the instructor-led fee, or suspend the option.</li><li>Learners should attend agreed sessions or give reasonable notice. Disputes can be reported to support and we will review the platform records.</li></ul> },
  { id: 'payments', title: 'Payments, subscriptions and refunds', body: <p>Prices are shown before you pay. Payments are processed by our third-party payment provider; we do not store full card details. Subscriptions renew until cancelled and can be cancelled at any time, taking effect at the end of the current billing period. Refunds are available only as the course or path creator has stated: within the refund period the creator sets for that course or path (a period of 0 days means no refunds), and not afterwards, except where applicable consumer law requires otherwise.</p> },
  { id: 'payouts', title: 'Creator earnings and payouts', body: <ul><li>Creators earn their agreed share of each sale. Earnings become withdrawable once the refund period for that sale has ended.</li><li>Payouts are sent to a bank account you have verified. Changing bank details pauses withdrawals for 48 hours, and a minimum withdrawal amount applies.</li><li>We may hold or review a payout, for example where refund or chargeback rates are unusually high, and may pause payouts where we suspect fraud or a breach of these Terms.</li><li>Where the payment gateway cannot send a payout automatically, an administrator may disburse it manually (for example by bank transfer) and record the channel and reference for audit. You will be notified when it is paid.</li><li>Refunded sales are deducted from your earnings.</li></ul> },
  { id: 'conduct', title: 'Acceptable use', body: <ul><li>No unlawful, harassing, hateful, infringing or deceptive content or behaviour.</li><li>No attempts to disrupt, probe or bypass the security of the platform, or to access data that is not yours.</li><li>No sharing of accounts, automated scraping, or misuse of the AI assistant to produce harmful content.</li></ul> },
  { id: 'projects', title: 'Projects, submissions and AI features', body: <p>Work you submit remains yours. You allow us, the course creator and assigned graders to review it for feedback and grading. AI-generated feedback and answers are provided to assist learning and may be inaccurate; they are not professional advice and are not a substitute for a tutor's judgement.</p> },
  { id: 'ip', title: 'Intellectual property', body: <p>The Intellect name, logo, software and design are owned by us or our licensors. These Terms do not transfer any ownership to you.</p> },
  { id: 'termination', title: 'Suspension and termination', body: <p>You may close your account at any time. We may suspend or terminate accounts that breach these Terms, create risk or legal exposure, or are inactive for an extended period, and will give notice where reasonably practicable.</p> },
  { id: 'liability', title: 'Disclaimers and limitation of liability', body: <p>Intellect is provided "as is" and "as available". We do not guarantee uninterrupted service or specific learning, career or income outcomes. To the maximum extent permitted by law, we are not liable for indirect or consequential loss, and our total liability for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing here limits liability that cannot be limited by law.</p> },
  { id: 'changes', title: 'Changes to these Terms', body: <p>We may update these Terms from time to time. Material changes will be announced on the platform or by email, and continued use after the effective date means you accept them.</p> },
  { id: 'law', title: 'Governing law', body: <p>These Terms are governed by the laws of the Federal Republic of Nigeria, and the Nigerian courts have jurisdiction, without affecting any mandatory consumer rights you have in your country of residence.</p> },
];

export default function Terms() {
  usePageMeta({
    title: 'Terms of Service',
    description: 'The terms that govern your use of Intellect as a learner, creator or partner: accounts, content, payments, acceptable use and liability.',
    keywords: ['Intellect terms of service', 'terms and conditions', 'learning platform terms'],
  });
  return (
    <LegalLayout
      title="Terms of Service"
      intro="Plain-language rules for learning, teaching and selling on Intellect."
      updated="December 27, 2026"
      sections={sections}
      sibling={{ to: '/privacy', label: 'Read our Privacy Policy' }}
    />
  );
}
