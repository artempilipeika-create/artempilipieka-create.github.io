import {msDefault,msPlan,msOpening,msCabinetPlan,tracks,finishes,inserts} from './modus-ms161.mjs';
import {findSpace} from './placement.mjs';

const id=name=>document.getElementById(name);
const num=v=>String(Number(v.toFixed(2))).replace('.',',');
const opt=(v,label,selected)=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+label+'</option>';
const newPiece=()=>({kind:'wood',mm:null});
const leafName=(pattern,i)=>(i+1)+' · '+(pattern[i]==='0'?'сзади':'спереди');
function chart(plan,selected){
  const frame=document.createElement('div');
  frame.className='ms-frame';
  frame.style.setProperty('--metal',finishes[plan.finish][1]);
  frame.style.width=Math.max(33,Math.min(100,plan.B/plan.T*100))+'%';
  frame.style.height=Math.max(32,Math.min(100,plan.T/plan.B*135))+'%';
  plan.leaves.forEach((l,i)=>{
    const lane=document.createElement('i'),door=document.createElement('button');
    door.className='ms-door';door.type='button';door.dataset.leaf=i;
    door.setAttribute('aria-label','Створка '+(i+1));door.setAttribute('aria-pressed',String(i===selected));
    door.style.zIndex=String(l.lane+1);lane.style.bottom=-(14+9*l.lane)+'px';
    lane.style.left=door.style.left=l.x*100/plan.B+'%';
    lane.style.width=door.style.width=plan.W*100/plan.B+'%';
    for(const p of l.pieces){
      const span=document.createElement('span');span.className='ms-'+p.kind;
      span.style.flex=String(p.span);door.append(span);
    }
    const label=document.createElement('b');label.textContent=i+1;door.append(label);
    frame.append(door,lane);
  });
  return frame;
}
export function cabinetDoorControls(ui){
  const s=ui.fields,r=s.coupeMS161,opening=msOpening(s);
  const box=document.createElement('fieldset');
  const line=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;box.append(n);return n};
  line('legend','Двери купе · Modus MS 161');
  line('strong','Проём '+opening.width+' × '+opening.height+' мм');
  line('p','Проём рассчитывается по корпусу. На направляющие и зазор оставлено 100 мм по глубине.');
  try{
    const p=msCabinetPlan(s);
    line('p',p.n+' ств. · '+num(p.W)+' × '+p.H+' мм · '+finishes[p.finish][0]+' '+p.finish);
    line('p',(p.system==='off'?'Без доводчика':'Доводчик '+p.system)+(p.includesLower?' · ролики в комплекте':' · '+p.rollers));
    p.leaves.forEach((l,i)=>line('p',(i+1)+'. '+l.pieces.map(b=>b.name).join(' / ')));
      if(s.drawerBanks?.some(Boolean)||s.fittings?.length){
        const limits=line('details','');
        const summary=document.createElement('summary');summary.textContent='Ограничители хода дверей';limits.append(summary);
        const info=document.createElement('p');
        info.textContent='Максимальный сдвиг от закрытого положения, мм. Пустое поле — до края дорожки или соседней двери. Учитывайте стопоры и доводчики.';limits.append(info);
        for(const [i,leaf] of p.leaves.entries()){
          const row=document.createElement('div');row.className='ms-flex';
          for(const [k,direction] of ['влево','вправо'].entries()){
            const label=document.createElement('label'),input=document.createElement('input');
            label.textContent='Дверь '+(i+1)+' '+direction;
            Object.assign(input,{type:'number',min:0,max:5800,step:1,value:r.travel?.[i]?.[k]??'',placeholder:'Авто'});
            input.onchange=()=>{
              if(!input.reportValidity())return;
              r.travel??=p.leaves.map(()=>[null,null]);
              r.travel[i][k]=input.value===''?null:input.valueAsNumber;
              if(r.travel.every(pair=>pair.every(v=>v==null)))delete r.travel;
              ui.changed();
            };
            label.append(input);row.append(label);
          }
          limits.append(row);
        }
      }
  }catch(e){line('p',e.message).setAttribute('role','alert');}
  const b=line('button','Настроить двери и вставки');b.type='button';b.className='assistant-primary';b.dataset.coupeEdit='';
  b.onclick=()=>ui.app.modus.open({...opening,modus_ms161:r},recipe=>{
    s.coupeMS161=recipe;ui.changed(true);ui.form.querySelector('[data-coupe-edit]')?.focus();
  });
  ui.form.append(box);
}

export class ModusUI{
  constructor(app){
    this.app=app;
    this.button=document.createElement('button');
    this.button.type='button';this.button.id='ms161-add';this.button.textContent='＋  Двери купе · MS 161';
    id('module-scopes').after(this.button);
    this.card=document.createElement('section');this.card.id='ms161-card';this.card.hidden=true;
    id('template-info').before(this.card);
    this.dialog=document.createElement('dialog');this.dialog.id='ms161';this.dialog.setAttribute('aria-labelledby','ms161-title');
    document.body.append(this.dialog);
    this.button.onclick=()=>this.open(null);
    this.card.onclick=e=>{
      if(e.target.closest('[data-ms-open]'))this.open(this.app.adapter.selected);
      if(e.target.closest('[data-ms-b3d]'))id('b3d-download')?.click();
    };
    this.dialog.addEventListener('click',event=>this.click(event.target.closest('button')));
    this.dialog.addEventListener('input',e=>{
      const t=e.target;
      if(t.type!=='number')return;
      const val=t.value===''&&!t.validity.badInput?null:t.valueAsNumber;
      if(t.name==='width'||t.name==='height')this[t.name]=val;
      else this.recipe.leaves[this.active][Number(t.dataset.row)].mm=val;
      this.preview();
    });
    this.dialog.addEventListener('change',e=>{
      const t=e.target;if(t.tagName!=='SELECT')return;
      if(t.name==='kind')this.recipe.leaves[this.active][Number(t.dataset.row)].kind=t.value;
      else this.recipe[t.name]=t.value;
      this.paint();
    });
  }
  dispose(){this.button.remove();this.card.remove();this.dialog.remove()}
  sync(){
    const it=this.app.adapter.selected;
    this.card.hidden=!it?.modus_ms161;
    if(this.card.hidden)return;
    const plan=msPlan(it.width,it.height,it.modus_ms161);
    if(id('studio-item-type'))id('studio-item-type').textContent='Купе';
    this.card.innerHTML='<strong>Купе MS 161 · '+plan.finish+'</strong><p>Проём '+plan.B+' × '+plan.T+' мм · '+plan.n+' ств.</p>'+
      '<p>Створка '+num(plan.W)+' × '+plan.H+' мм · '+(plan.system==='off'?plan.rollers:plan.system)+'</p>'+
      '<button data-ms-open type="button">Изменить двери и вставки</button>'+
      (id('b3d-download')?'<button data-ms-b3d type="button" class="secondary">БАЗИС .b3d</button>':'');
  }
  open(it,applyRecipe=null){
    if(it&&!it.modus_ms161)return;
    this.applyRecipe=applyRecipe;this.original=it;
    this.width=it?.width??Math.min(1800,Math.floor(this.app.adapter.room.width));
    this.height=it?.height??Math.min(2400,Math.floor(this.app.adapter.room.height));
    this.recipe=it?structuredClone(it.modus_ms161):msDefault();
    this.active=0;this.savedLeaves=[];this.paint();this.dialog.showModal();
  }
  paint(){
    const r=this.recipe,n=r.leaves.length,i=this.active;
    const select=(name,title,options)=>'<label>'+title+'<select name="'+name+'">'+
      Object.entries(options).map(([v,label])=>opt(v,label,r[name])).join('')+'</select></label>';
    const row=(piece,j)=>'<div class="ms-row"><span>'+(j+1)+'</span><select name="kind" aria-label="Вставка '+(j+1)+'" data-row="'+j+'">'+
      Object.entries(inserts).map(([k,[name]])=>opt(k,name,piece.kind)).join('')+'</select>'+
      '<input data-row="'+j+'" type="number" step="any" min="50" max="3000" aria-label="Высота зоны '+(j+1)+'" placeholder="Авто" value="'+(piece.mm??'')+'">'+
      '<button type="button" data-remove="'+j+'" aria-label="Удалить вставку '+(j+1)+'" '+(r.leaves[i].length===1?'disabled':'')+'>×</button></div>';
    this.dialog.innerHTML=`
      <header><div><small>MODUS &nbsp; / &nbsp; MS 161</small><h2 id="ms161-title">Двери купе</h2></div>
        <button type="button" data-action="exit" aria-label="Закрыть">×</button></header>
      <main>
        <section class="ms-design">
          <div class="ms-fields">
            <label>Ширина проёма, мм<input name="width" type="number" min="500" max="5800" value="${this.width??''}"></label>
            <label>Высота проёма, мм<input name="height" type="number" min="500" max="3000" value="${this.height??''}"></label>
          </div>
          <div class="ms-flex"><strong>Створки</strong><div class="ms-buttons">${[2,3,4,5].map(v=>'<button data-count="'+v+'" aria-pressed="'+(n===v)+'">'+v+'</button>').join('')}</div></div>
          <div class="ms-layouts">${tracks[n].map(p=>'<button type="button" data-pattern="'+p+'" aria-label="'+[...p].map((v,i)=>leafName(p,i)).join(', ')+'" aria-pressed="'+(r.pattern===p)+'">'+[...p].map(v=>'<span class="ms-lane'+v+'"></span>').join('')+'</button>').join('')}</div>
          <small>Вид сверху. Нижняя линия ближе к вам.</small>
          <div class="ms-fields">
            ${select('finish','Профили',Object.fromEntries(Object.entries(finishes).map(([k,[v]])=>[k,k+' · '+v])))}
            ${select('seal','Уплотнитель 10/4',{BK:'Чёрный',CL:'Прозрачный'})}
            ${select('closer','Мягкое закрывание',{off:'Без доводчика',auto:'Автоподбор',D1:'D1 · до 30 кг',D2:'D2 · до 35 кг',D3:'D3 · 15–30 кг',D4:'D4 · 30–50 кг'})}
            ${select('rollers','Комплект роликов',{'R3+':'R3+ · пластик',R4:'R4 · силикон'})}
          </div>
          <h3>Заполнение сверху вниз</h3>
          <div class="ms-buttons">${r.leaves.map((l,j)=>'<button data-leaf="'+j+'" aria-pressed="'+(j===i)+'">'+(j+1)+'</button>').join('')}<small>${r.pattern[i]==='0'?'Задняя':'Передняя'} дорожка</small></div>
          <div class="ms-label">Материал <span>Зона, мм</span></div>
          ${r.leaves[i].map(row).join('')}
          <small>Задайте высоту до оси разделителя. Пустые поля поделят остаток поровну.</small>
          <div class="ms-actions"><button data-action="add" ${r.leaves[i].length>=12?'disabled':''}>＋ Вставка</button>
            <button data-action="equal">Поровну</button><button data-action="reverse">Перевернуть</button></div>
          <div class="ms-actions"><button data-action="align">Выровнять стыки у всех</button><button data-action="copy">Повторить на всех</button></div>
        </section>
        <section class="ms-results"><div class="ms-stage"></div><div class="ms-info"></div>
        <details><summary>Комплект и расход</summary><div class="ms-bom"></div></details>
        <small>${this.applyRecipe?'Размеры проёма заданы корпусом шкафа.':'Глубина установки 80 мм. Корпус в комплект не входит.'} Масса расчётная. Перед изготовлением проверьте вес и посадку механизмов по <a href="https://modusline.by/documents.html" target="_blank" rel="noopener noreferrer">схеме Modus</a>.</small>
        </section>
      </main>
      <footer><span role="alert"></span><button data-action="save">${this.original?'Применить':'Добавить в 3D'}</button></footer>`;
    if(this.applyRecipe)for(const el of this.dialog.querySelectorAll('[name=width],[name=height]'))el.readOnly=true;
    this.preview();
  }
  preview(){
    const el=s=>this.dialog.querySelector(s),err=el('[role=alert]'),save=el('[data-action=save]');
    const r=this.recipe,i=this.active;
    err.textContent='';save.disabled=false;el('[name=rollers]').disabled=false;
    try{
      const p=msPlan(this.width,this.height,r),leaf=p.leaves[i];
      el('.ms-stage').replaceChildren(chart(p,i));
      const mount=el('.ms-stage .ms-frame');
      // Keep catches on the fixed track and carriages with the moving leaf.
      for(const [idx,door] of [...mount.querySelectorAll('button')].entries()){
        for(const side of ['left','right']){
          const roller=document.createElement('em');roller.className='ms-roll '+side;
          if(!p.includesLower&&p.rollers==='R4')roller.classList.add('silicone');
          door.append(roller);
        }
        for(const device of p.devices.filter(d=>d.i===idx&&d.kind==='closer')){
          const closer=document.createElement('em');
          closer.className='ms-close '+(device.side<0?'left':device.side>0?'right':'centre');
          door.append(closer);
        }
      }
      el('[name=rollers]').disabled=p.includesLower;
      leaf.pieces.forEach((g,j)=>{el('input[data-row="'+j+'"]').placeholder=num(g.span)});
      const close=p.system==='off'?p.rollers:p.system+' · '+(p.includesLower?'нижние ролики в комплекте':p.rollers)+
        (p.system==='D1'&&p.W<=780||p.system==='D2'&&p.W<=600?' · в одну сторону':'');
      el('.ms-info').innerHTML='<div class="ms-flex"><strong>Створка '+(i+1)+'</strong><b>'+num(p.W)+' × '+p.H+' мм</b></div>'+
        '<p>≈ '+num(leaf.kg)+' кг · '+close+'</p><h3>Размеры вставок, мм</h3>'+
        leaf.pieces.map((b,j)=>'<div class="ms-flex"><span>'+(j+1)+'. '+b.name+'</span><b>'+num(b.w)+' × '+num(b.h)+'</b></div>').join('')+
        (p.system!=='off'?'<p>Зелёные отметки сверху · доводчики '+p.system+'. Эскиз без монтажной присадки.</p>':'')+
        (leaf.dividers.length?'<p>Оси MS 415 от низа створки, мм · '+leaf.dividers.map(num).join(' / ')+'</p>':'');
      el('.ms-bom').innerHTML=p.lines.map(l=>'<div class="ms-flex"><span>'+l.code+(l.length?' · '+Math.round(l.quantity*1000/l.length)+' × '+num(l.length)+' мм':'')+'</span><b>'+num(l.quantity)+' '+l.unit+'</b></div>').join('');
    }catch(e){
      save.disabled=true;err.textContent=e.message;
      el('.ms-stage').textContent='Проверьте параметры';el('.ms-info').textContent='';el('.ms-bom').textContent='';
    }
  }
  click(b){
    if(!b)return;
    const r=this.recipe,rows=r.leaves[this.active],d=b.dataset;
    if(d.action==='exit')return this.dialog.close();
    if(d.action==='save')return this.save();
    if(d.count){
      const n=Number(d.count);
      if(n===r.leaves.length)return;
      r.leaves.forEach((l,i)=>{this.savedLeaves[i]=l});
      r.leaves=Array.from({length:n},(_,i)=>this.savedLeaves[i]??[newPiece()]);
      this.active=Math.min(this.active,n-1);r.pattern=tracks[n][0];
      if(r.travel)r.travel=r.leaves.map((_,i)=>r.travel[i]??[null,null]);
    }else if(d.pattern)r.pattern=d.pattern;
    else if(d.leaf!==undefined)this.active=Number(d.leaf);
    else if(d.remove!==undefined&&rows.length>1)rows.splice(Number(d.remove),1);
    else if(d.action==='add'&&rows.length<12)rows.push(newPiece());
    else if(d.action==='equal')rows.forEach(x=>{x.mm=null});
    else if(d.action==='reverse')rows.reverse();
    else if(d.action==='copy')r.leaves=r.leaves.map(()=>structuredClone(rows));
    else if(d.action==='align')r.leaves=r.leaves.map(l=>rows.map((p,j)=>({kind:(l[j]??l.at(-1)).kind,mm:p.mm})));
    else return;
    this.paint();
  }
  save(){
    const {app,recipe,original,width,height}=this,a=app.adapter;
    try{
      msPlan(width,height,recipe);
      if(this.applyRecipe){
        const apply=this.applyRecipe;this.applyRecipe=null;this.dialog.close();apply(structuredClone(recipe));return;
      }
      const draft={...original,item_id:original?.item_id||'ms161-'+crypto.randomUUID(),module_type:'modus_ms161',
        name:original?.name||'Двери купе · MS 161',width,height,depth:80,body_height:height,base_height:0,base:'plinth',layout:'doors',drawers:0,
        shelves:[],handles:'handleless',countertopEnabled:false,worktop_thickness:0,x:original?.x??0,z:original?.z??0,rotation:original?.rotation??0,modus_ms161:structuredClone(recipe)};
      if(original&&width!==original.width){
        const along=original.rotation%180?'z':'x';
        const span=along==='z'?a.room.depth:a.room.width;
        const limit=(span-width)/2;
        if(Math.abs(Math.abs(original[along])-(span-original.width)/2)<.5)
          draft[along]=Math.sign(original[along])*limit;
        else draft[along]=Math.max(-limit,Math.min(limit,original[along]));
      }
      const next=original?draft:findSpace(draft,a.items,a.room,a.selected,{enabled:true,alignment:'front',wallOffset:0,autoRotate:true});
      if(!next)throw Error('Для этого проёма нет места в комнате. Проверьте ширину и высоту.');
      const issue=a.validate(next);if(issue)throw Error(issue);
      if(!app.interaction.change('Двери купе MS 161',()=>original?a.replace(next):a.insert(next)))throw Error(id('status').textContent||'Сначала завершите замер комнаты.');
      this.dialog.close();app.workspace?.panel('right',true,{focus:true});app.scene.fit('selected');
    }catch(e){this.dialog.querySelector('[role=alert]').textContent=e.message}
  }
}
