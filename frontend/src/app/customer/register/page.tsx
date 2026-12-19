import { redirect } from 'next/navigation';

/**
 * Legacy compatibility route -> redirects to the single canonical customer registration at /register,
 * preserving any ?redirect= or ?ref= query parameters.
 */
export default async function LegacyCustomerRegisterRedirect({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params || {})) {
    if (typeof val === 'string') qs.set(key, val);
    else if (Array.isArray(val) && val[0]) qs.set(key, val[0]);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  redirect(`/register${suffix}`);
}
