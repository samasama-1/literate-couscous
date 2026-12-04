import {notFound} from 'next/navigation';
import DesignReview from './review';
export const metadata = {title:'Public site design review',robots:{index:false,follow:false}};
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <DesignReview/>;}
