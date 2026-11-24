import {acknowledgeOperationsAlert} from '@/app/actions/operations-alerts';
import {orderDb} from '@/lib/orders/db';
import styles from './workspace.module.css';
type Incident={code:string;active:boolean;first_seen_at:string;last_seen_at:string;resolved_at:string|null;acknowledged_at:string|null};
export default async function OperationsAlerts(){
 if(process.env.OPERATIONS_ALERTS_INSTALLED!=='true')return <section className={styles.panel}><h2>Operational alerts</h2><p>Prepared but not installed/activated. Alerts are not yet being sent to hello@samasama.sg.</p></section>;
 const {data,error}=await orderDb().rpc('operations_alert_report');
 if(error||!data)return <section className={styles.panel}><h2>Operational alerts</h2><p role="alert">Monitoring status unavailable. Do not assume operations are healthy.</p></section>;
 const time=(v:string|null)=>v?new Date(v).toLocaleString('en-SG',{timeZone:'Asia/Singapore'}):'Not recorded';
 return <section className={styles.panel}><h2>Operational alerts</h2><p>Destination: hello@samasama.sg · Monitor {data.controls?.enabled?'enabled':'disabled'} · Last evaluation: {time(data.controls?.last_checked_at)}</p>
 <p>Acknowledgement records ownership; hourly reminders continue until the underlying issue clears.</p><p>Shared email budgets apply. A mailbox or platform outage can prevent alerts; this dashboard and independent external monitoring remain necessary.</p>
 {data.incidents?.length?<ul>{data.incidents.map((i:Incident)=><li key={i.code}>{i.code.replaceAll('_',' ')} · {i.active?'Action required':'Recovered'} · {time(i.active?i.first_seen_at:i.resolved_at)}{i.active&&(i.acknowledged_at?<span> · Acknowledged {time(i.acknowledged_at)}</span>:<form action={acknowledgeOperationsAlert}><input type="hidden" name="code" value={i.code}/><button type="submit" className={styles.button}>Acknowledge</button></form>)}</li>)}</ul>:<p>No incidents recorded. Confirm the monitor is enabled and its last evaluation is fresh before treating this as healthy.</p>}
 <p>Backup: {data.backup?.outcome||'Unknown'} · Last successful capture: {time(data.backup?.last_captured_at)}</p>
 {data.deliveries?.some((d:{status:string})=>['review','failed'].includes(d.status))&&<p role="alert">An alert delivery requires operator review. Never blindly resend an uncertain notification.</p>}
 </section>;
}
