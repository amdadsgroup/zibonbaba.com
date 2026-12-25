import { redirect } from 'next/navigation';

export default function LegacySuperAdminSecurityRedirect() {
  redirect('/admin?tab=security');
}
