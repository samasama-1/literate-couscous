import {notFound} from 'next/navigation';
import OperationsSetupPreview from './preview';
export const metadata={title:'Payment, delivery and support preview',robots:{index:false,follow:false}};
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <OperationsSetupPreview/>;}
