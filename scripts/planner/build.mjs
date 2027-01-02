// Static production assets only. Keep the unbundled HTML as the source of
// ordering and the Node import graph as the source of production calculations.
import {build,transform} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';

const cabinet=resolve('backend/v2/cabinet_assets'),planner=join(cabinet,'planner');
const outdir=resolve(process.argv[2]||'backend/v2/planner_build');
mkdirSync(outdir,{recursive:true});
const template=read(join(cabinet,'constructor-next.html'),'utf8').split('<template id="constructor-assets">')[1].split('</template>')[0];
const assets=[...template.matchAll(/(?:src|href)="\/account\/([^"?]+)/g)].map(m=>m[1]);
const css=assets.filter(f=>f.endsWith('.css')),classic=assets.filter(f=>f.endsWith('.js'));
const modules=assets.filter(f=>f.endsWith('.mjs'));
const boundary=classic.indexOf('catalogue-drilling.js');
if(boundary<1||classic[boundary+1]!=='3d.js'||modules.at(-1)!=='planner/entry.mjs')throw Error('Check constructor boot order');
const ordered=classic.slice(0,boundary);
const provided=new Set(ordered.map(file=>join(cabinet,file)));
const files=new Set();
function emit(label,ext,data){
  const hash=createHash('sha256').update(data).digest('hex').slice(0,16);
  const name='mf-build-'+label+'-'+hash+'.'+ext;
  write(join(outdir,name),data);
  files.add(name);
  return name;
}
const common={charset:'utf8',legalComments:'inline',target:'es2022'};
async function pack(group,label,loader='js'){
  // Keep top-level names shared by 3d.js, the studio adapter and bridge.
  const text=group.map(f=>read(join(cabinet,f),'utf8')).join(loader==='js'?'\n;\n':'\n');
  const output=await transform(text,{...common,loader,minifyWhitespace:true});
  return emit(label,loader,output.code);
}
const styles=await pack(css,'studio','css');
const core=await pack(ordered,'catalogue');
const studio=await pack(classic.slice(boundary+1),'studio');
const boot=await pack(['constructor-boot.js'],'boot');
// Only large render-only tables are deferred. Do not defer dimensions, rules,
// drill positions or material assignments. The JSON is emitted byte-for-byte.
const deferred=new Set(['blum-case-0-meshes','blum-case-1-meshes','blum-case-2-meshes','blum-case-3-meshes',
  'sink-drawer-geometry','kitchen-basket-meshes','lower-dryer-meshes',
  'cabinet-hanger-geometry','wardrobe-fitting-meshes','wardrobe-z1-meshes',
  'wardrobe-prime-meshes','blum-application-meshes','kitchen-corner-hinge-meshes','prime-drawer-mesh']);
const native=modules.slice(0,-1).concat('planner/drawer-board-defaults.mjs');
const result=await build({
  ...common, entryPoints:{native:'mf-build-native',editor:join(planner,'entry.mjs')},
  bundle:true,format:'esm',splitting:true,minify:true,metafile:true,outdir,
  entryNames:'mf-build-[name]-[hash]',chunkNames:'mf-build-part-[hash]',outExtension:{'.js':'.mjs'},
  plugins:[{name:'planner',setup(ctx){
    ctx.onResolve({filter:/^mf-build-native$/},()=>({path:'mf-build-native',namespace:'boot'}));
    ctx.onLoad({filter:/.*/,namespace:'boot'},()=>({
      resolveDir:cabinet,contents:native.map(name=>"import './"+name+"';").join('\n')
    }));
    ctx.onResolve({filter:/^\.\.?\//},args=>{
      const path=resolve(args.resolveDir,args.path.split('?')[0]);
      // Side-effect imports in the Node shims have already been executed as
      // classic browser scripts, in dependency order.
      if(provided.has(path)){
        if(args.kind!=='import-statement')throw Error('Unexpected classic dependency '+path);
        return {path,namespace:'provided'};
      }
      return {path};
    });
    ctx.onLoad({filter:/.*/,namespace:'provided'},()=>({contents:''}));
    // The two studio textures are shared public files, independent of
    // account-specific material cards, selections and private uploads.
    ctx.onLoad({filter:/(?:scene|room-surfaces|room-interiors)\.mjs$/},args=>{
      const contents=read(args.path,'utf8').replace(
        /\/account\/planner\/materials\/(studio-matte|egger-h1180-st37)\.(jpg|webp)/g,
        (url,name,ext)=>'/account/planner/'+emit(name,ext,read(join(planner,'materials',name+'.'+ext))));
      return {contents};
    });
    ctx.onLoad({filter:/-mesh\.mjs$/},args=>{
      const source=read(args.path,'utf8');
      const contents=source.replace(/import (\w+) from '\.\/([\w-]+)\.json' with \{type:'json'\};/g,
        (line,id,name)=>{
          if(!deferred.has(name))return line;
          const data=read(join(planner,name+'.json'));
          const file=emit(name,'json',data);
          const object=JSON.parse(data);
          const index=Object.keys(name==='wardrobe-z1-meshes'?object.meshes:object);
          return 'const '+id+'=meshSource("/account/planner/'+file+'",'+JSON.stringify(index)+');';
        });
      if(contents!==source)return {contents:"import {meshSource} from './mesh-source.mjs';\n"+contents};
    });
  }}]
});
const outputs=result.metafile.outputs;
const find=name=>basename(Object.keys(outputs).find(path=>basename(path).startsWith('mf-build-'+name+'-')));
const preload=new Set();
function include(path){
  if(preload.has(basename(path)))return;
  preload.add(basename(path));
  for(const entry of outputs[path].imports){
    if(entry.kind==='import-statement')include(entry.path);
  }
}
for(const [path,meta] of Object.entries(outputs)){
  files.add(basename(path));
  if(meta.entryPoint&&/(?:mf-build-native|\/(?:entry|scene|canvas-renderer)\.mjs)$/.test(meta.entryPoint))include(path);
}
for(const file of deferred){
  if(![...files].some(f=>f.startsWith('mf-build-'+file+'-')))throw Error('Missing deferred visual '+file);
}
const manifest={styles,boot,core,studio,native:find('native'),editor:find('editor'),preload:[...preload],files:[...files]};
write(join(outdir,'manifest.json'),JSON.stringify(manifest,null,2));
console.log('Constructor:',files.size,'files,',preload.size,'initial modules');
