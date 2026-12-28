import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRevisions,deskItem,groupDesk} from '../../backend/v2/cabinet_assets/planner/project-comparison.mjs';

test('side-by-side comparison identifies actual changed panels, hardware, decor, position and prices',()=>{
 const make=(width,mat,qty,price)=>({scene:{items:[1,2].map(n=>({item_id:'p'+n,name:'Полка '+n,width,height:18,depth:550,
   body_variant_id:mat,assistant_carcass:{group_id:'grp',name:'Шкаф',spec:{hinges:{count:qty}}}}))},
   price:{complete:true,with_hardware:price},materials:{a:'Ясень',b:'Бук'}});
 const a=make(380,'a',3,300),b=make(500,'b',4,299.21);
 const before=JSON.stringify([a,b]);
 const rows=compareRevisions(a,b);
 assert.equal(rows.filter(x=>x.category==='Фурнитура и наполнение').length,1);
 assert.equal(rows.filter(x=>x.first==='Ясень'&&x.last==='Бук').length,2);
 assert.equal(rows.filter(x=>x.category==='Размеры и положение'&&x.last==='500').length,2);
 assert.ok(rows.some(x=>x.last==='-0,79 BYN'));
 assert.equal(JSON.stringify([a,b]),before);
 b.price.complete=false;
 assert.equal(compareRevisions(a,b).some(x=>x.name.startsWith('Разница')),false);
 b.price={complete:true,with_hardware:200,currency:'EUR'};
 assert.equal(compareRevisions(a,b).some(x=>x.name.startsWith('Разница')),false);
});

test('comparison survives cabinet insertion, legacy projects, zero prices and empty lists',()=>{
 const a={name:'Проект',scene:{width:1300},price:{complete:true,with_hardware:0}};
 const b={name:'Проект',scene:{items:[{item_id:'x',width:720,height:2000,depth:480,name:'Шкаф'}]}};
 const rows=compareRevisions(a,b);
 assert.ok(rows.some(x=>x.category==='Состав'&&x.first==='—'&&x.last==='720 × 2000 × 480 мм'));
 assert.ok(rows.some(x=>x.first==='0,00 BYN'&&x.last==='Нет расчёта'));
});

test('desk groups only the requested projects, sorts dates, completed tasks never appear as overdue',()=>{
 const row=(id,card,extra={})=>deskItem({project_id:id,updated_at:'2026-12-02',card,...extra},'2026-12-11');
 const list=[
   row('a',{client_name:'Наталья',address:'Липовая',measure_date:'2026-10-10',installation_date:'2026-12-21',measure_done:true,responsible:'Алексей'}),
   row('b',{client_name:'Наталья',address:'Бирюзовая',measure_date:'2026-10-20',responsible:'Катя'},{proposal:2}),
   row('c',{order_reference:'M-321',measure_date:'2026-10-09',project_stage:'Завершён',responsible:'Татьяна'}),
   row('d',{order_reference:'M-3199',measure_date:'2026-12-13',responsible:'Катя'},{proposal:3,accepted_at:'2026-10-15'}),
 ];
 assert.deepEqual(groupDesk(list,{filter:'pending'}).get('Все проекты').map(r=>r.project_id),['b']);
 assert.deepEqual(groupDesk(list,{filter:'overdue'}).get('Все проекты').map(r=>r.project_id),['b']);
 assert.deepEqual(groupDesk(list,{filter:'measure_date',by:'manager'}).get('Катя').map(r=>r.project_id),['b','d']);
 assert.deepEqual(groupDesk(list,{query:'ЛИПОВ',by:'client'}).get('Наталья').map(r=>r.project_id),['a']);
 assert.deepEqual(groupDesk(list,{filter:'orders',by:'order'}).get('M-3199').map(r=>r.project_id),['d']);
})
