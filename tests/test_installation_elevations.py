from io import BytesIO

from pypdf import PdfReader

from backend.v2.installation_elevations import position, wall_objects
from backend.v2.production_drawing_pack import render
from tests.test_manual_assembly import shelf_case


def mounted_case():
    scene=shelf_case(4)
    for it in scene['items']:
        it['z']=-1270
        it['assistant_carcass']['position']['z']=-1270
    scene['room']=dict(width=4500,depth=3100,height=2700,setup_complete=True,
        measurements=dict(walls=[dict(wall='a',niche=dict(widths_mm=[835,830,820],
          heights_mm=[2550,2545,2542],offset_mm=1800,lean_side='right',assembly='upright',
          gaps=dict(left=12,right=14,bottom=0,top=18,rear=25)))]),
        features=[dict(id=str(i),kind=kind,wall=wall,offset=offset,width=width,elevation=height,
                       height=h,projection=depth) for i,(wall,kind,offset,width,height,h,depth) in enumerate([
         ('a','window',340,1250,850,1320,0),('a','socket',2720,160,520,82,5),('a','pipe',4350,50,0,2700,70),
         ('b','door',200,900,0,2100,0),('c','water',840,60,525,60,33),('d','switch',1950,90,1150,80,6)])])
    return scene


def test_wall_orientation_and_standoff():
    box=((-600,100), (100,2090), (-1190,-670))
    room={'width':3000,'depth':2400}
    assert position(room,'a',box)[0]==(900,100,700,1990,10)
    assert position(room,'b',box)[0]==(10,100,520,1990,1400)
    assert position(room,'c',box)[0]==(900,100,700,1990,1870)
    assert position(room,'d',box)[0]==(10,100,520,1990,900)


def test_service_not_projected_twice_on_a_column():
    room={'features':[dict(id='x',kind='shaft',wall='b',width=500,height=2100,offset=400,elevation=0,projection=220),
                      dict(id='y',kind='socket',wall='d',width=80,height=80,offset=55,elevation=330,mount_id='x',mount_face='end')]}
    assert not list(wall_objects(room,'d'))
    row=list(wall_objects(room,'b'))[1]
    assert row[2]==(900,330,0,80,0) and '55' in row[4]


def test_room_sheets_keep_installation_distinct_from_drill_maps():
    scene=mounted_case()
    original=render('Тест',scene,{},version=7,edition=True,book='steps')
    text=[page.extract_text() for page in PdfReader(BytesIO(original)).pages]
    for w in 'ABCD':
        assert sum('Развёртка стены '+w in t for t in text)==1
    rear=next(t for t in text if 'Развёртка стены A' in t)
    for word in ('Розетка','Окно','Труба','слева 12','справа 14','сзади 25','Пенал','От стены 25'):
        assert word in rear
    assert 'справа налево' in next(t for t in text if 'Развёртка стены C' in t)
    assert 'Положение изделий' in ''.join(text)
