'use client';

import {useState} from 'react';
import styles from './workspace.module.css';

const messages: Record<string, string> = {
  CRM_CONNECTION_OK: 'CRM authorization and required Orders fields passed. Existing failed jobs still require review.',
  CRM_CONFIGURATION: 'CRM configuration is incomplete or uses an unsupported region or module.',
  CRM_AUTHORIZATION: 'Zoho rejected CRM authorization. Check the CRM client, secret and refresh token together.',
  CRM_FIELD_CONFIGURATION: 'Zoho could not provide the required Orders fields, or a field is missing or lacks API access.',
  CRM_CONNECTION_FAILED: 'The connection check could not complete. Check connectivity and try again later.',
  CHECK_UNAVAILABLE: 'The check is temporarily unavailable. Wait a few minutes before trying again.',
  INVALID_ORIGIN: 'The check was blocked. Refresh this page and try again.',
  UNAUTHORIZED: 'Your admin session has expired. Sign in again.',
};

export default function CrmDiagnostic() {
  const [result, setResult] = useState('');
  const [pending, setPending] = useState(false);
  async function run() {
    setPending(true);
    setResult('');
    try {
      const response = await fetch('/api/admin/crm-diagnostic', {method: 'POST', cache: 'no-store'});
      const data = await response.json();
      const code = typeof data.result === 'string' ? data.result : '';
      if (/^CRM_FIELD_INVALID:[A-Za-z_]+$/.test(code)) {
        setResult('The CRM field ' + code.slice('CRM_FIELD_INVALID:'.length) + ' is missing, has a different type, or does not allow API create and update.');
      } else if (/^CRM_FIELDS_ZOHO_(INVALID_MODULE|OAUTH_SCOPE_MISMATCH|NO_PERMISSION|INVALID_URL_PATTERN|INVALID_REQUEST_METHOD|INVALID_DATA|MANDATORY_NOT_FOUND|AUTHORIZATION_FAILED|INVALID_TOKEN|NOT_SUPPORTED)$/.test(code)) {
        setResult('Zoho field-settings response: ' + code.slice('CRM_FIELDS_ZOHO_'.length) + '.');
      } else if (/^CRM_FIELDS_HTTP_[1-5][0-9]{2}$/.test(code)) {
        setResult('Zoho returned HTTP ' + code.slice(-3) + ' when reading Orders field settings. Check CRM permissions and the module.');
      } else {
        setResult(messages[code] || messages.CRM_CONNECTION_FAILED);
      }
    } catch {
      setResult(messages.CRM_CONNECTION_FAILED);
    } finally {
      setPending(false);
    }
  }
  return <section className={styles.panel}>
    <h2>CRM connection check</h2>
    <p>Check authorization and the Orders module fields without creating or updating CRM records.</p>
    <button className={styles.button} disabled={pending} onClick={run}>{pending ? 'Checking…' : 'Check CRM connection'}</button>
    {result && <p role="status">{result}</p>}
  </section>;
}
