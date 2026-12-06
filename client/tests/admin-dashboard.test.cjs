const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const file = 'src/pages/admin/AdminDashboardPage.tsx';
const jsx = (type, props) => ({type,props});
let response, allowed=true, refreshes=0;
const stub = {
  'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:({children})=>children},
  '../../api/admin':{useAdminStats:()=>({...response,refetch:()=>{refreshes++}})},
  '../../auth/useAuth':{useAuth:()=>({can:()=>allowed,me:null})},
  '../../components/ui/ErrorMessage':{default:({error})=>error?'Error':''},
  '../../components/ui/Loading':{default:()=> 'Loading'},
  '../../hooks/usePageTitle':{usePageTitle:()=>{}},
  '../../lib/format':{formatNaira: n=>`NGN ${n}`},
};
const mod={exports:{}};
new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText)(name=>stub[name],mod,mod.exports);
const render=mod.exports.default;
function text(x){if(Array.isArray(x))return x.map(text).join(' ');if(x==null||typeof x==='boolean')return '';if(typeof x!=='object')return String(x);if(typeof x.type==='function')return text(x.type(x.props));return text(x.props.children);}
function find(x,type){if(Array.isArray(x))return x.flatMap(n=>find(n,type));if(!x||typeof x!=='object')return [];if(typeof x.type==='function')return find(x.type(x.props),type);return [...(x.type===type?[x]:[]),...find(x.props.children,type)];}
response={data:{orders:{paid:0,revenueNgn:null}}};
let view=render();assert.match(text(view),/0\s+paid/);assert.match(text(view),/Unavailable/);assert.match(text(view),/Some statistics are unavailable/);
find(view,'button')[0].props.onClick();assert.equal(refreshes,1);
response={error:new Error('index'),data:undefined};assert.match(text(render()),/Error/);assert.match(text(render()),/Unavailable/);
response={isLoading:true};assert.match(text(render()),/Loading/);
allowed=false;response={data:{orders:{revenueNgn:42}}};assert.doesNotMatch(text(render()),/NGN 42/);assert.match(text(render()),/Welcome/);
console.log('Admin Overview passed: partial, missing, failed, loading, zero, refresh and permission-gated rendering.');
