import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
async function load(path,imports={},env=process.env){
 const source=await readFile(new URL(path,import.meta.url),'utf8'),m={exports:{}};
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInThisContext('(function(require,module,exports,process){'+code+'\n})')(name=>{if(name==='server-only')return{};assert.ok(name in imports,`Unexpected import ${name}`);return imports[name];},m,m.exports,{env});return m.exports;
}
const settings=await load('../src/lib/site-settings.ts');
test('approved delivery rates multiply by units and unknown products never silently get free delivery',()=>{
 for(const name of ['Everyday Air','Studio-Air',' Studio Air ','STUDIO–AIR']){assert.equal(settings.standardDeliveryCents(name,1),1500);assert.equal(settings.standardDeliveryCents(name,10),15000);}
 for(const name of ['Single Stack Steamer/Airfryer','Double Stack Steamer/Airfryer']){assert.equal(settings.standardDeliveryCents(name,2),4000);assert.equal(settings.standardDeliveryCents(name,10),20000);}
 assert.equal(settings.standardDeliveryCents('Unconfigured airfryer',1),null);
 for(const quantity of [0,-1,11,1.5,NaN,Infinity,'2'])assert.throws(()=>settings.standardDeliveryCents('Everyday Air',quantity),/INVALID_QUANTITY/);
});
test('deposit and balance references fit PayNow without truncating the identifying code',()=>{
 const code='SAMA-0123456789ABCDEF';
 assert.equal(settings.paynowReference(code),code);assert.equal(settings.paynowReference(code).length,21);
 assert.equal(settings.paynowReference(code,true),code+'-BAL');assert.equal(settings.paynowReference(code,true).length,25);
 for(const code of ['SAMA-0123456789ABCDEFF','SAMA-0123456789abcDEF','example',' SAMA-0123456789ABCDEF'])assert.throws(()=>settings.paynowReference(code),/INVALID_PAYMENT_REFERENCE/);
});
test('payment defaults are the approved public instructions and explicit environment settings are preserved',()=>{
 const defaults=settings.paymentInstructions({});
 assert.equal(defaults.payee,'ONG & T. T. Trading PTE LTD');assert.equal(defaults.uen,'201605951MSMS');assert.equal(defaults.qr,'/payments/paynow.png');
 assert.equal(settings.paymentInstructions({PAYNOW_UEN:' OtherUEN '}).uen,'OtherUEN');
 assert.equal(settings.paymentInstructions({PAYNOW_UEN:''}).uen,'');
 assert.equal(new URL(settings.SUPPORT_WHATSAPP_URL).pathname,'/6596951883');
});
test('admin fee suggestions preserve explicit saved fees and require a quote for unconfigured products',async()=>{
 const jsx=(type,props)=>({type,props});
 const{default:Form}=await load('../src/components/admin/DiscountQuoteForm.tsx',{
  'react':{useActionState:()=>[{},()=>{},false],useState:v=>[v,()=>{}]},'react/jsx-runtime':{jsx,jsxs:jsx},
  '@/app/actions/discounts':{quoteDiscountOrder:()=>{throw Error('must not submit');}},'./order-presentation':{money:n=>`S$${(n/100).toFixed(2)}`},'./workspace.module.css':{default:{}},'@/lib/site-settings':settings,
 });
 function deliveryField(tree){if(!tree||typeof tree!=='object')return; if(tree.type==='input'&&tree.props.name==='delivery')return tree.props;for(const c of [tree.props?.children].flat(Infinity)){const found=deliveryField(c);if(found)return found;}}
 const base={id:'preview',revision:1,quantity:2,method:'delivery',productName:'Everyday Air',unit:10900};
 assert.equal(deliveryField(Form(base)).value,'30.00');
 assert.equal(deliveryField(Form({...base,delivery:0})).value,'0.00');
 assert.equal(deliveryField(Form({...base,delivery:1000})).value,'10.00');
 const unknown=deliveryField(Form({...base,productName:'Other'}));assert.equal(unknown.value,'');assert.equal(unknown.required,true);
 assert.equal(deliveryField(Form({...base,method:'collection'})).value,'0');
});

test('shared payment panel refuses malformed references/amounts and never requests payment for missing setup or a zero balance',async()=>{
 const jsx=(type,props)=>({type,props});
 const{default:Panel}=await load('../src/components/PaymentInstructions.tsx',{'react/jsx-runtime':{jsx,jsxs:jsx},'next/image':()=>null,'./payment-instructions.module.css':{default:{}}});
 const payment={...settings.APPROVED_PAYMENT,configured:true},reference=settings.paynowReference('SAMA-0123456789ABCDEF',true);
 const render=change=>Panel({payment,reference,amountCents:5000,...change});
 const valid=JSON.stringify(render());assert.match(valid,/SAMA-0123456789ABCDEF-BAL/);assert.match(valid,/201605951MSMS/);assert.match(valid,/credited funds/);
 for(const amountCents of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>render({amountCents}),/INVALID_PAYMENT_INSTRUCTIONS/);
 assert.throws(()=>render({reference:reference+'X'}),/INVALID_PAYMENT_INSTRUCTIONS/);
 assert.ok(!JSON.stringify(render({amountCents:0})).includes('Bill reference'));
 assert.match(JSON.stringify(render({payment:{configured:false}})),/Please wait/);
 assert.match(JSON.stringify(render({payment:{configured:true}})),/Please wait/);
});

test('published payment and collection policies agree across checkout, named collector and fee hold settings',async()=>{
  const copy = await load('../src/lib/collections/policy-copy.ts');
  for (const fulfilment of ['true','false']) {
    for (const collector of ['true','false']) {
      for (const hold of ['true','false']) {
        const {policies} = await load('../src/lib/policies.ts', {'./collections/policy-copy':copy}, {
          FULFILMENT_V2_ENABLED:fulfilment, COLLECTION_AUTH_INSTALLED:collector, COLLECTION_FEE_HOLD_INSTALLED:hold
        });
        for (const policy of [policies.collection,policies.refunds,policies.terms]) {
          assert.match(policy.body,/remaining balance at the collection desk/);
          assert.doesNotMatch(policy.body,/within 14 calendar days|may be forfeited|paid when you confirm/i);
          assert.equal(policy.body.includes('no cap'),fulfilment === 'true');
          assert.equal(policy.body.includes('New storage charges are currently paused'),fulfilment === 'true' && hold === 'true');
        }
        assert.equal(policies.collection.body.includes('owner-only link expires'),collector === 'true');
      }
    }
  }
});

test('homepage renders configured price bands and verified units at the Studio-Air tier boundary',async()=>{
  const {batchPricing} = await load('../src/lib/batches/pricing.ts');
  const visibility = await load('../src/lib/batches/public-content.ts');
  const {renderToStaticMarkup} = await import('react-dom/server');
  const runtime = await import('react/jsx-runtime');
  const batch = {batch_id:'live',product_id:'studio',confirmed_quantity:424,target_capacity:1000,
    minimum_verified_units:423,tier_2_start:424,tier_3_start:713,tier_1_price:119,tier_2_price:109,tier_3_price:99,deposit_amount:59.5};
  const product = {id:'studio',name:'Studio-Air'};
  const productQuery = {select(){return this;},in:async()=>({data:[product]})};
  const batchQuery = {
    select(){return this;},neq(column,id){assert.equal(column,'batch_id');assert.equal(id,visibility.INTERNAL_TEST_BATCH_ID);return this;},
    eq(){return this;},gt(){return this;},order:async()=>({data:[batch]})
  };
  const {default:Home} = await load('../src/app/page.tsx',{
    'react/jsx-runtime':runtime, 'next/link':{default:({children,href})=>runtime.jsx('a',{href,children})},
    '@/lib/batches/public-content':visibility, '@/lib/batches/pricing':{batchPricing},
    '@/lib/batches/server':{batchPageTime:()=>({now:0})},
    '@/lib/samasamaStandard':{STANDARD_PAGE_PATH:'/the-samasama-standard',STANDARD_PILLARS:[]},
    '@/lib/supabase':{supabase:{from:table=>table==='products'?productQuery:batchQuery}}
  });
  const html = renderToStaticMarkup(await Home());
  for (const text of ['S$109.00','423 verified units','289 more to reach S$99.00','424–712 units','Batch limit: 1000 units']) assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/newsletter|to unlock next tier/i);
});
