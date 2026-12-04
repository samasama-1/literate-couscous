import {notFound} from 'next/navigation';
import Home from '@/app/page';
export const metadata = {title:'Homepage design preview',robots:{index:false,follow:false}};
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <Home/>;}
