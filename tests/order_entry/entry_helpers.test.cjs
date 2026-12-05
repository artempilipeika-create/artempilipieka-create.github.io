const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('backend/v2/cabinet_assets/entry_helpers.js','utf8')+';this.helpers=MFEntry;',ctx);const h=ctx.helpers;
const rows=matrix=>matrix.map((r,i)=>({row:i+1,cells:Object.fromEntries(r.map((value,j)=>[String.fromCharCode(65+j),{value}]))}));
test('pasted workshop details keep a decimal, zero quantity, edges and quoted notes',()=>{
 const draft=h.pastedCutRows('№\tДлина (Х)\tШирина (У)\tКол-во\tХ1\tХ2\tY1\tY2\tПримечание\r\n7\t610,5\t400\t0\tx\t\tE-22\t\t"Проверить\nкромку ""слева"""','sizes');
 assert.equal(draft.workshop,true);
 assert.deepEqual(JSON.parse(JSON.stringify(draft.parts)),[{length:'610,5',width:'400',qty:'0',L1:'x',L2:'',W1:'E-22',W2:'',comments:'Проверить\nкромку "слева"'}]);
});
test('pasting checks the column layout and keeps an empty quantity for correction',()=>{
 const draft=h.pastedCutRows('600\t400\t2\n650\t420\t','sizes');
 assert.equal(draft.workshop,false);
 assert.equal(draft.parts[1].qty,'');
 assert.throws(()=>h.pastedCutRows('№\tДлина\tШирина\n1\t600\t400','workshop'),/количество/);
 assert.throws(()=>h.pastedCutRows('Материал\tДлина\tШирина\tКоличество\n621 PO\t650\t300\t1','sizes'),/одного материала/);
 assert.throws(()=>h.pastedCutRows('1\t600\t400\t2\tx','sizes'),/порядок колонок/);
});
test('legacy block shape detects dimensions without swallowing company preamble',()=>{
 const result=h.detect(rows([['','Company'],['ЛДСП 621 PO','','','Количество','в','н','л','п','текстура','наименование'],['',600,400,2,1,0,1,0,'','Полка'],['',700,300,1,1,0,0,1,'','Боковина']]));
 assert.equal(result.start,2);assert.equal(result.end,2);assert.equal(result.mapping.length,'B');assert.equal(result.mapping.width,'C');assert.equal(result.mapping.L1,'E');assert.equal(result.blocks,true);
});
test('multirow Russian headers and side aliases remain independent',()=>{
 const result=h.detect(rows([['№','Материал','Длина','Ширина','Количество','Кромка','Кромка'],['','','','','','Х1','У2'],[1,'621 PO',600,400,2,1,1]]));
 assert.equal(result.end,2);assert.equal(result.mapping.L1,'F');assert.equal(result.mapping.W2,'G');assert.equal(result.mapping.material,'B');
});
test('edge hints require exact decor and sufficient width',()=>{
 const m={article:'621 PO',thickness:18};const edges=[{edge_id:'good',article:'621 РО',width:22},{edge_id:'wrong',article:'621 PE',width:22},{edge_id:'prefix',article:'1621 PO',width:22},{edge_id:'narrow',article:'621 PO',width:16}];
 assert.equal(h.edgeDefault(m,edges),'good');assert.equal(h.edgeDefault(m,[...edges,{edge_id:'wider',article:'621 PO',width:23}]),'good');
});
test('visible autocomplete ranks full codes first and also searches names and geometry',()=>{
 const materials=[{article:'1621 PO',name:'Дуб тёмный'},{article:'621 PE',name:'Белый',thickness:18,length:2440},{article:'621 PO',name:'Дуб светлый',thickness:18,length:2800}];
 assert.equal(h.materialMatches(materials,'621 РО')[0].article,'621 PO');
 assert.equal(h.materialMatches(materials,'дуб светлый 2800')[0].article,'621 PO');
 assert.equal(h.materialMatches(materials,'unknown').length,0);
});
test('v9-style exact material detection separates similar article codes',()=>{
 const materials=[{variant_id:'po',article:'621 PO',name:'Пепел PO',thickness:18},{variant_id:'pe',article:'621 PE',name:'Пепел PE',thickness:18},{variant_id:'h1180',article:'H1180 ST37',name:'Дуб',thickness:18},{variant_id:'h11800',article:'H11800 ST37',name:'Другой дуб',thickness:18}];
 assert.equal(h.exactMaterial(materials,'621 PE','').variant_id,'pe');
 assert.equal(h.exactMaterial(materials,'','ЛДСП EGGER H1180 ST37 Дуб 18 мм').variant_id,'h1180');
 assert.equal(h.exactMaterial(materials,'','ЛДСП H11800 ST37 Другой дуб').variant_id,'h11800');
 assert.equal(h.exactMaterial(materials,'621 PX',''),null);
});
test('exact material treats duplicate labels of one current variant as one choice',()=>{
 const materials=[{variant_id:'same',article:'621 PE',name:'Название A',thickness:18},{variant_id:'same',article:'621 PE',name:'Название B',thickness:18},{variant_id:'po',article:'621 PO',name:'Другой',thickness:18}];
 assert.equal(h.exactMaterial(materials,'621 PE','')?.variant_id,'same');
 assert.equal(h.exactMaterial(materials,'621 PO','')?.variant_id,'po');
});
test('edge designation matches a complete article, ranks sizes, rejects conflicting structure and brand',()=>{
 const m={article:'621 PO',thickness:18,manufacturer:'Test'};
 const edge=(id,designation,width=22,thickness=1,manufacturer='Test')=>({edge_id:id,article:id,designation,width,thickness,manufacturer});
 const edges=[edge('bad','621 POX'),edge('pe','621 PE'),edge('prefix','1621 PO'),edge('brand','621 PO',22,1,'Other'),edge('wide','621 PO',43),edge('thin','Для 621 РО, белый',22,.4),edge('best','Для 621 PO / 777 PE')];
 assert.equal(h.edgeCandidates(m,edges).map(e=>e.edge_id).join(','),'best,thin,wide');
 assert.equal(h.edgeDefault(m,edges),'best');
 assert.equal(h.edgeDefault({...m,family:'customer'},edges),null);
 assert.equal(h.edgeDefault({article:'()',thickness:18},edges),null);
});
test('group edge selection updates every marked side and preserves manual exceptions',()=>{
 const rows=[{edges:{L1:{edge_id:'old',selection_mode:'auto'},L2:{edge_id:'old',selection_mode:'manual'},W1:{edge_id:'special',selection_mode:'manual'},W2:{edge_id:null,selection_mode:'manual',unresolved:false}}},{edges:{L1:{edge_id:null,selection_mode:'auto',unresolved:true},L2:{edge_id:null,selection_mode:'manual',unresolved:false},W1:{edge_id:'old',selection_mode:'auto'}}}];
 const r=h.applyGroupEdgeSelection(rows,'old','new');
 assert.equal(r.changed,3);assert.equal(r.protectedSides,2);
 assert.equal(rows[0].edges.L1.edge_id,'new');assert.equal(rows[0].edges.L1.selection_mode,'auto');
 assert.equal(rows[0].edges.L2.edge_id,'old');assert.equal(rows[0].edges.L2.selection_mode,'manual');
 assert.equal(rows[0].edges.W1.edge_id,'special');assert.equal(rows[0].edges.W1.selection_mode,'manual');
 assert.equal(rows[0].edges.W2.edge_id,null);assert.equal(rows[0].edges.W2.selection_mode,'manual');
 assert.equal(rows[1].edges.L1.edge_id,'new');assert.equal(rows[1].edges.L1.unresolved,false);
 assert.equal(rows[1].edges.L2.edge_id,null);assert.equal(rows[1].edges.W1.edge_id,'new');
});
test('AUTO preserves manual SKU and explicit NONE',()=>{
 for(const previous of [{edge_id:'manual',selection_mode:'manual'},{edge_id:null,selection_mode:'manual'}])assert.equal(h.autoEdge(previous,'new'),previous);
 assert.equal(h.autoEdge({edge_id:'old',selection_mode:'auto'},'new').edge_id,'new');assert.equal(h.autoEdge(undefined,'new').selection_mode,'auto');
});
test('glue recognition merges copy/ready pair and keeps different backing material',()=>{
 const a={draft_row_id:'a',resolution_reason:'ok',variant_id:'front',materialLabel:'Front 18',supply_source:'company',length:600,width:400,qty:2,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:10,_sourceGlueText:'Гот.дет тол 36мм'};
 const b={draft_row_id:'b',resolution_reason:'ok',variant_id:'back',materialLabel:'Back 18',supply_source:'company',length:600,width:400,qty:2,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:11,_sourceGlueText:'Полка (Копия)'};
 const rows=h.recognizeGlueRows([a,b]);assert.equal(rows.length,1);assert.equal(rows[0].route,'glued_18_18');assert.equal(rows[0].variant_id,'front');assert.equal(rows[0].glue_backing.variant_id,'back');assert.equal(rows[0].glue_backing.draft_row_id,'b');
});
test('glue pairing recovers unresolved backing from current catalogue source article',()=>{
 const a={draft_row_id:'a',variant_id:'front',materialLabel:'Front 18',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:10,_sourceGlueText:'Гот.дет тол 36 мм',_materialSource:'QA621 PO'};
 const b={draft_row_id:'b',variant_id:null,materialLabel:'Материал не выбран',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:11,_sourceGlueText:'Полка (Копия)',_materialSource:'621 PE'};
 const materials=[{variant_id:'back',article:'621 PE',name:'Другой декор',thickness:18,length:2440,width:1220}];
 const rows=h.recognizeGlueRows([a,b],materials);assert.equal(rows.length,1);assert.equal(rows[0].route,'glued_18_18');assert.equal(rows[0].glue_backing.variant_id,'back');
});
test('glue backing deduplicates duplicate catalogue labels sharing one current variant',()=>{
 const a={draft_row_id:'a',variant_id:'front',materialLabel:'Front 18',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:10,_sourceGlueText:'Гот.дет тол 36 мм',_materialSource:'QA621 PO'};
 const b={draft_row_id:'b',variant_id:null,materialLabel:'Материал не выбран',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:11,_sourceGlueText:'Полка (Копия)',_materialSource:'621 PE'};
 const materials=[{variant_id:'back',article:'621 PE',name:'Название A',thickness:18,length:2440,width:1220},{variant_id:'back',article:'621 PE',name:'Название B',thickness:18,length:2440,width:1220}];
 const rows=h.recognizeGlueRows([a,b],materials);assert.equal(rows.length,1);assert.equal(rows[0].glue_backing.variant_id,'back');
});
test('glue backing accepts multiple current variants only when physical identity is identical',()=>{
 const a={draft_row_id:'a',variant_id:'front',materialLabel:'Front 18',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:10,_sourceGlueText:'Гот.дет тол 36 мм',_materialSource:'QA621 PO'};
 const b={draft_row_id:'b',variant_id:null,materialLabel:'Материал не выбран',supply_source:'company',length:600,width:400,qty:1,route:'solid',edges:{},_sourcePosition:'7',_sourceRow:11,_sourceGlueText:'Полка (Копия)',_materialSource:'621 PE'};
 const same=[{variant_id:'back-a',article:'621 PE',name:'A',thickness:18,length:2440,width:1220},{variant_id:'back-b',article:'621 PE',name:'B',thickness:18,length:2440,width:1220}];
 const rows=h.recognizeGlueRows([structuredClone(a),structuredClone(b)],same);assert.equal(rows.length,1);assert.ok(rows[0].glue_backing.variant_id);
 const conflict=[...same,{variant_id:'back-c',article:'621 PE',name:'C',thickness:18,length:2800,width:2070}];
 const unresolved=h.recognizeGlueRows([structuredClone(a),structuredClone(b)],conflict);assert.equal(unresolved.length,2);
});
test('same position and geometry without glue evidence stays as two normal details',()=>{
 const a={draft_row_id:'a',variant_id:'front',length:500,width:300,qty:1,route:'solid',edges:{},_sourcePosition:'8',_sourceRow:3,_sourceGlueText:'Полка'};
 const b={draft_row_id:'b',variant_id:'front',length:500,width:300,qty:1,route:'solid',edges:{},_sourcePosition:'8',_sourceRow:4,_sourceGlueText:'Полка'};
 const rows=h.recognizeGlueRows([a,b]);assert.equal(rows.length,2);assert.equal(rows[0].route,'solid');assert.equal(rows[1].route,'solid');
});
test('explicit 36mm hint enables same-material glue without consuming another row',()=>{
 const a={draft_row_id:'a',variant_id:'front',length:500,width:300,qty:1,route:'solid',edges:{},_sourcePosition:'',_sourceRow:3,_sourceGlueText:'Склейка тол 36 мм'};
 const rows=h.recognizeGlueRows([a]);assert.equal(rows.length,1);assert.equal(rows[0].route,'glued_18_18');assert.equal(rows[0].glue_backing,null);
});
test('preview grouping separates physical variants and keeps zero quantities',()=>{
 const mk=(thickness,qty)=>({original:{values:{material:'621 PO',thickness,qty}},resolution:{}});
 const groups=h.previewGroups([mk(18,0),mk(18,2),mk(16,1)]);assert.equal(groups.length,2);assert.equal(groups[0].rows.length,2);assert.equal(groups[0].rows[0].original.values.qty,0);
});
