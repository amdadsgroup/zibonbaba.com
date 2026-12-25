import { redirect } from 'next/navigation';

export default function LegacySuperAdminAccountsRedirect() {
  redirect('/admin?tab=admin-users');
}
