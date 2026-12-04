'use client';
import {useState} from 'react';
import styles from './review.module.css';
const pages=[
 ['Payment & delivery','/design-review/operations','Approved delivery rates, PayNow recipient/reference and WhatsApp support. Example only; do not pay.'],
 ['Homepage','/design-review/home','The existing homepage and current public batch listings. No coming-soon setting changed.'],
 ['Campaign','/campaign-preview','Product photography, shortlist cards and registration. Preview data only.'],
 ['How it works','/how-it-works','A shared introduction and a clear, numbered buying journey.'],
 ['The Standard','/the-samasama-standard','Our editorial page: the same colours and typography, with room for the detail.'],
 ['FAQ','/faq','A quieter question-and-answer layout with consistent reading widths.'],
 ['Factory direct','/why-factory-direct','The sourcing story, in the same visual family.'],
 ['Collection & delivery','/collection-delivery','Policies share one readable document layout. Commercial copy needs final review.'],
 ['Discount terms','/campaign-offer-terms','The same policy layout for the campaign reward.'],
 ['Privacy','/privacy','Consistent document typography, spacing and hierarchy.'],
 ['Terms','/terms','Review deposit verification, minimum units and payment timing.'],
 ['Refunds','/refunds-and-replacements','Review cancellation requests, refund timing and the collection deadline.'],
 ['Referrals','/referrals','The shared policy layout extends to referral terms.'],
 ['Order lookup','/lookup','Submissions are blocked in this visual review.'],
 ['Appointments','/appointments','Includes the honest not-yet-configured state. Booking is disabled here.'],
];
export default function DesignReview(){
 const [selected,setSelected]=useState(0),[mobile,setMobile]=useState(false);const [label,path,note]=pages[selected];
 return <div className={styles.review}>
  <header className={styles.header}><div><span className={styles.kicker}>SamaSama · Design review</span><h1>One site. One visual language.</h1><p>Warm neutrals, olive accents and a little more breathing room.</p></div><div className={styles.status}><span/>Local preview · Coming-soon blocker retained</div></header>
  <div className={styles.workspace}><aside className={styles.sidebar}><p className={styles.kicker}>Review the pages</p><nav aria-label="Preview pages">{pages.map(([name,target],i)=><button key={target} type="button" aria-pressed={selected===i} onClick={()=>setSelected(i)}><span>{String(i+1).padStart(2,'0')}</span>{name}<span aria-hidden="true">↗</span></button>)}</nav><div className={styles.palette}>{['#4a533c','#faf8f5','#f5f2eb','#2e3326'].map(c=><span key={c} style={{background:c}}/>)}</div><p className={styles.asideNote}>Your existing palette, refined. No external fonts or new tracking.</p></aside>
   <section className={styles.stage} aria-label="Page preview"><div className={styles.toolbar}><div><strong>{label}</strong><p>{note}</p></div><div className={styles.devices}><button aria-pressed={!mobile} onClick={()=>setMobile(false)}>Desktop</button><button aria-pressed={mobile} onClick={()=>setMobile(true)}>Mobile</button></div></div><div className={styles.viewport}><iframe key={`${path}-${mobile}`} className={mobile?styles.mobile:styles.desktop} src={path} title={`${label} ${mobile?'mobile':'desktop'} preview`} sandbox="allow-same-origin"/></div><p className={styles.disclaimer}>Visual review only. Scripts, form submissions and external booking are disabled in the frame. This page is unavailable in production.</p></section>
  </div>
 </div>;
}
