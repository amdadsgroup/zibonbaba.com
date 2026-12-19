import { redirect } from 'next/navigation';

/**
 * Legacy compatibility route -> redirects to canonical /customer/auth?mode=register
 */
export default async function LegacyCustomerRegisterRedirect({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  qs.set('mode', 'register');
  for (const [key, val] of Object.entries(params || {})) {
    if (key === 'mode') continue;
    if (typeof val === 'string') qs.set(key, val);
    else if (Array.isArray(val) && val[0]) qs.set(key, val[0]);
  }
  redirect(`/customer/auth?${qs.toString()}`);
}
