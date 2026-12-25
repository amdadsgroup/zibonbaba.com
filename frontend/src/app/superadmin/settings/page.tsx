import { redirect } from 'next/navigation';

export default function LegacySuperAdminSettingsRedirect() {
  redirect('/admin?tab=settings');
}
