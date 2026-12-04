import {verifyAdminAccess} from '@/lib/adminAuth';
import {limitRequest} from '@/lib/campaigns/security';
import {prepareCrm} from '@/lib/order-integrations/crm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const reply = (result: string, status = 200) =>
    Response.json({result}, {status, headers: {'Cache-Control': 'no-store'}});
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return reply('INVALID_ORIGIN', 403);

  let admin;
  try {
    admin = await verifyAdminAccess();
  } catch {
    return reply('UNAUTHORIZED', 403);
  }

  try {
    await limitRequest('admin-crm-diagnostic', 3, 600, admin.email);
  } catch {
    return reply('CHECK_UNAVAILABLE', 429);
  }

  const config = {
    clientId: process.env.ZOHO_CLIENT_ID || '',
    clientSecret: process.env.ZOHO_CLIENT_SECRET || '',
    refreshToken: process.env.ZOHO_REFRESH_TOKEN || '',
    accountsUrl: process.env.ZOHO_ACCOUNTS_URL || '',
    apiUrl: process.env.ZOHO_API_DOMAIN || '',
    module: process.env.ORDER_CRM_MODULE || '',
  };

  try {
    await prepareCrm(config);
    return reply('CRM_CONNECTION_OK');
  } catch (error) {
    const safe = ['CRM_CONFIGURATION', 'CRM_AUTHORIZATION', 'CRM_FIELD_CONFIGURATION'];
    return reply(error instanceof Error && safe.includes(error.message) ? error.message : 'CRM_CONNECTION_FAILED');
  }
}
