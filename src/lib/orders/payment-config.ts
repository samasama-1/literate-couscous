import 'server-only';
import {paymentInstructions} from '../site-settings';
export function paymentConfig(){
  const {uen,payee,qr:image}=paymentInstructions(process.env);
  const qr=image && /^\/[a-zA-Z0-9/_ .-]+\.(png|jpg|jpeg|webp)$/.test(image) && !image.includes('..') && !image.startsWith('//') ? image : undefined;
  return {uen,payee,qr,configured:!!(uen&&payee)};
}
