import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('Running Delivery Ecosystem & Lifecycle Security test suite...');

// 1. Immutable DeliveryStatusHistory written on status transitions
const statusApi = read('src/app/api/delivery/orders/[id]/status/route.ts');
assert(statusApi.includes('requireDeliveryMan(request)'), 'Delivery status API must require rider auth');
assert(statusApi.includes('deliveryManId: userId'), 'Delivery status API must enforce rider ownership');
assert(statusApi.includes('executeOrderStatusTransition'), 'Delivery status API must use server-side state machine');
assert(statusApi.includes('deliveryStatusHistory.create'), 'Delivery status API must persist immutable DeliveryStatusHistory');

// 2. Delivery Status History Timeline API ownership isolation
const histApi = read('src/app/api/delivery/orders/[id]/history/route.ts');
assert(histApi.includes('getAuthUser(request)'), 'History API must require authentication');
assert(histApi.includes('assignment.deliveryManId !== authUser.id'), 'History API must block cross-rider IDOR');

// 3. Rider Notification Center API
const notifApi = read('src/app/api/delivery/notifications/route.ts');
assert(notifApi.includes('requireDeliveryMan(request)'), 'Delivery notifications API must require rider auth');
assert(notifApi.includes('userId: context.user.id'), 'Delivery notifications API must scope strictly to rider userId');

// 4. Zero fabricated customer phone fallback in Delivery Dashboard API
const dashApi = read('src/app/api/delivery/dashboard/route.ts');
assert(!dashApi.includes('+8801700000000'), 'Delivery dashboard API must not invent fake phone numbers');

// 5. Delivery Manager Analytics & Exceptions module wired cleanly in Light Mode
const mgrPage = read('src/app/staff/delivery/page.tsx');
assert(mgrPage.includes('DeliveryManagerAnalyticsModule'), 'Delivery Manager page must integrate DeliveryManagerAnalyticsModule');
assert(mgrPage.includes("'analytics'"), 'Delivery Manager page must expose analytics tab');

const mgrAnalytics = read('src/components/delivery/delivery-manager-analytics.tsx');
assert(mgrAnalytics.includes('Export Dispatch CSV'), 'Delivery Manager analytics must support CSV export');
assert(mgrAnalytics.includes('/admin/delivery-network'), 'Delivery Manager analytics must link to Delivery Network zones');
assert(!mgrAnalytics.includes('bg-slate-950') && !mgrAnalytics.includes('bg-gray-950'), 'Delivery Manager analytics must stay in Light Mode');

console.log('ALL DELIVERY ECOSYSTEM & LIFECYCLE TESTS PASSED');
