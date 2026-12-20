"""Use an isolated room, the real catalogue visual resolver, and intercepted project I/O."""
import sys
from wardrobe_surround_smoke import ORIGIN,ROOT,button,exercise,finish,panels
from wardrobe_library_smoke import mock_library
from backend.v2.material_visuals import user_textures
from backend.v2.catalogue_model import safe_item

OAK='/account/planner/materials/user-4bee8fc831ca27665cfabb04.jpg'
IDS=['84d5b0c8-3cc8-5059-90cb-11420d5ef1f2','5415b381-3866-5111-8855-e69a584d1da2',
     '52141a45-1e96-57e9-9336-732f53c70d4c','6b566323-0d7e-5219-a0f2-a0b8b4e45f77']
CAT={k:safe_item(dict(user_textures()['variants'][k],kind='material',variant_id=k),'test') for k in IDS}
URLS=[CAT[k]['visual']['texture_url'] for k in IDS]


from pathlib import Path
from base64 import b64decode
from PIL import Image,ImageChops
from io import BytesIO

def shot(page,name,wardrobe):
    encoded=page.evaluate("""async wardrobe=>{
        const {capturePresentation}=await import('/account/planner/presentation-capture.mjs');
        const app=MF_PLANNER;
        const canvas=capturePresentation(app.scene,{width:wardrobe?1220:1500,height:wardrobe?1430:1020,view:wardrobe?'wardrobe':'threeQuarter',albumAngle:wardrobe?'left':null,style:'catalog'});
        return canvas.toDataURL('image/jpeg',.97).split(',')[1];
    }""",wardrobe)
    b=b64decode(encoded)
    path=ROOT/'surface-test'
    path.mkdir(exist_ok=True)
    (path/(name+'.jpg')).write_bytes(b)
    print('PASS export',name,len(b))
    return Image.open(BytesIO(b))
def verify(page,projects,pid):
    mock_library(page)
    if '--live' in sys.argv:
        for name in ["3d.js","planner/bridge.js","planner/state-adapter.mjs","planner/module-mesh.mjs","planner/coupe-preview.mjs","planner/modus-mesh.mjs","planner/scene.mjs","planner/wardrobe-preview.mjs","planner/room-pricing-ui.mjs"]:
            response=page.request.get(ORIGIN+'/account/'+name,max_redirects=0)
            assert response.status==200 and response.body()==(ROOT/'backend/v2/cabinet_assets'/name).read_bytes(),(name,response.status)
        print('PASS all nine released assets match the reviewed files')
    page.on('pageerror',lambda e: print('PAGE ERROR',e))
    page.on('console',lambda msg:print('CONSOLE',msg.text[:240]) if msg.type=='error' else None)
    page.on('requestfailed',lambda req:print('REQ FAIL',req.url[:160]))
    def lookup(route):
        key=route.request.url.split('?')[0].rsplit('/',1)[1]
        if key in CAT: print('CATALOGUE',key);route.fulfill(json=CAT[key])
        else: route.fallback()
    page.route('**/api/v2/catalogue/materials/*',lookup)
    # The default front's initial request must use our test cards too.
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('pid=>MF_PLANNER.bridge.open(pid)',pid)
    def oak(gid=None):
        page.wait_for_function("""([gid,url])=>{
          const a=MF_PLANNER,k=gid?a.scene.entries.get(gid+':top')?.group.slidingKit:a.assistant.livePreview.slidingKit;
          if(!k)return false;
          const wood=k.children.filter(m=>m.userData.modus?.kind==='wood');
          return wood.length>0&&wood.every(m=>m.material.map?.image?.naturalWidth>0&&m.material.map.image.getAttribute('src')===url)
           && k.children.filter(m=>m.userData.modus?.kind!=='wood').every(m=>!m.material.map);
        }""",arg=[gid,OAK],timeout=18000)
        print('PASS Wotan oak on door inserts only', 'preview' if gid is None else '3D scene')
    def side(gid,index=0):
        try: page.wait_for_function("""([gid,url])=>{
          const a=MF_PLANNER,parts=a.scene.entries.get(gid+':left').group.children.filter(m=>m.isMesh&&m.userData.role==='body');
          return parts.length&&parts.every(m=>m.material.map?.image?.naturalWidth>0&&m.material.map.image.getAttribute('src')===url);
        }""",arg=[gid,URLS[index]],timeout=36000)
        finally:
            print('SIDE',page.evaluate("""gid=>{
                const a=MF_PLANNER,it=a.adapter.items.find(x=>x.item_id===gid+':left'),id=it.body_variant_id;
                return [id,a.adapter.material(id)?.visual?.texture_url,a.scene.entries.get(it.item_id).group.children.slice(0,15).map(m=>[
                  m.isMesh,m.userData.role,m.material?.userData?.variantId,m.material?.map?.image?.naturalWidth,m.material?.map?.image?.getAttribute('src')])];
            }""",gid))
        print('PASS exact texture on unselected BYSPAN panel',CAT[IDS[index]]['article'])
    page.locator('#planner-assistant').click()
    page.locator('#planner-coupe').click()
    form=page.locator('#planner-assistant-dialog')
    button(form,'4. Фасады').click()
    oak()
    finish(page,form)
    gid,spec,_=panels(projects,pid)
    oak(gid)
    page.evaluate("""([gid,id])=>{const a=MF_PLANNER;a.adapter.select(gid+':top');
        a.scene.setDisplayMode('inspection');a.scene.setDisplayMode('normal');
        const it=a.adapter.items.find(x=>x.item_id===gid+':left');
        it.body_variant_id=id;a.scene.sync();a.bridge.refresh();
    }""",[gid,IDS[0]])
    side(gid)
    oak(gid)
    page.evaluate('() => MF_PLANNER.bridge.save()')
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('pid=>MF_PLANNER.bridge.open(pid)',pid)
    oak(gid)
    side(gid)
    print('PASS texture survives save and new document')
    before=shot(page,'Martin_Forest_100_SWN',True)
    page.evaluate("""([gid,id])=>{const a=MF_PLANNER;
        a.adapter.items.find(x=>x.item_id===gid+':left').body_variant_id=id;a.bridge.refresh();
    }""",[gid,IDS[1]])
    side(gid,1)
    after=shot(page,'Martin_Forest_365_SWN',True)
    import numpy as np
    diff=np.max(abs(np.asarray(before,dtype=float)-np.asarray(after,dtype=float)),axis=-1)
    changed=int((diff>8).sum())
    print('Changed pixels after editing only left panel',changed,'of',diff.size)
    assert 5000<changed<diff.size/2
    page.evaluate('() => MF_PLANNER.bridge.save()')
    page.evaluate("""([body,front,plinth,back])=>{
        const a=MF_PLANNER,it={item_id:'s1',name:'QA cabinet',module_type:'base_cabinet',width:600,height:820,depth:510,body_height:720,
          base_height:100,worktop_thickness:38,base:'plinth',layout:'doors',drawers:0,x:0,z:0,rotation:0,handles:'handleless',
          shelves:[{id:'lower',enabled:true,width_clearance:36,depth_clearance:1,thickness:18,offset_mm:225,material_variant_id:plinth},{id:'upper',enabled:true,width_clearance:36,depth_clearance:1,thickness:18,offset_mm:470,material_variant_id:front}],
          body_variant_id:body,front_variant_id:front,back_variant_id:back,plinthMaterialId:plinth,countertopMaterialId:'0cb4afc4-e60c-53fd-8409-24777829d031'};
        a.adapter.state.items=[it,{...it,item_id:'s2',x:600}];a.adapter.select(null);a.scene.sync();
        a.scene.xrayEnabled=true;a.scene.sync();a.scene.xrayEnabled=false;a.scene.sync();
    }""",IDS)
    check="""([body,front,plinth,back])=>{
        const a=MF_PLANNER,imgs={};
        const inspect=m=>{const r=m.userData.role;
          if(!m.isMesh||!m.visible||!['body','shelf','front','plinth','back','counter'].includes(r))return;
          const img=m.material.map?.image;
          const slot=r==='shelf'?m.userData.shelfId:r;
          (imgs[slot]??=new Set()).add(img?.naturalWidth?img.getAttribute('src'):null);
        };
        a.scene.entries.get('s1').group.traverse(inspect);a.scene.dressing.traverse(inspect);
        window.qaSurfaces=Object.fromEntries(Object.entries(imgs).map(([k,v])=>[k,[...v]]));
        return Object.entries({body,front,plinth,back,lower:plinth,upper:front}).every(([k,u])=>imgs[k]?.size===1&&imgs[k].has(u))
          && imgs.counter?.size===1&&!![...imgs.counter][0];
    }"""
    try:page.wait_for_function(check,arg=URLS,timeout=32000)
    finally:print('PROJECT SURFACES',page.evaluate('window.qaSurfaces'))
    shot(page,'Martin_Forest_Test_Kitchen',False)
    print('PASS wood cabinet, back, shelf, front, continuous plinth and worktop after X-ray')

if __name__=='__main__':exercise('--live' in sys.argv,verify)
