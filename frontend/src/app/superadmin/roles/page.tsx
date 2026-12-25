import { redirect } from 'next/navigation';

export default function LegacySuperAdminRolesRedirect() {
  redirect('/admin?tab=roles');
}
