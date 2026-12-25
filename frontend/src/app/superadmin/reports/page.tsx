import { redirect } from 'next/navigation';

export default function LegacySuperAdminReportsRedirect() {
  redirect('/admin?tab=reports');
}
