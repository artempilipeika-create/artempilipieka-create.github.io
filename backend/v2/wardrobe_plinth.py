"""Verify the assembled wardrobe row from installed post and toe-board coordinates."""
from math import pi

from .assistant_model import PLINTH_FEET

RADIUS=5
REAR_GAP=1
TOP_GAP=3


def notch_note(cut):
    return (f'Цоколь ряда · вырез спереди снизу {cut["depth"]:g} × {cut["height"]:g} мм '
            f'(глубина × высота), R{cut["radius"]} · 1 мм за планкой.')


def notch_path(cut):
    r=cut['radius']
    return cut['depth']+cut['height']-2*r+pi*r/2


def local(part):
    x,z=part.x,part.z
    return ((x,z),(z,-x),(-x,-z),(-z,x))[part.rotation//90]


def require(test):
    if not test:
        raise ValueError('Проверьте общий цоколь ряда, внутренние вырезы R5 и положение соседних шкафов.')


def validate_perimeter(items):
    """Local reference is the outside left edge and the front face of the post."""
    groups={}
    for it in items:
        m=it.assistant_carcass
        feet=m.spec.feet if m else None
        if feet and (feet.toeRear or feet.toeSkipFront or feet.toeGap):
            groups.setdefault(m.group_id,{})[it.item_id.split(':')[-1]]=it
    for parts in groups.values():
        left=parts.get('left')
        if not left:
            raise ValueError('Для проверки цоколя нужна левая боковина.')
        m=left.assistant_carcass
        s=m.spec
        t=s.thickness
        feet=s.feet
        x,z=local(left)
        edge=x-left.width/2
        front=z+left.depth/2
        back=front-s.depth
        def verify(key,xc,zc):
            part=parts.get(key)
            if not part or part.assistant_carcass!=m or part.rotation!=m.position.rotation:
                raise ValueError('Проверьте состав цоколя и поворот шкафа.')
            px,pz=local(part)
            if (abs(px-xc)>.001 or abs(pz-zc)>.001 or part.elevation_mm!=m.position.elevation_mm
                    or part.height!=feet.height-(feet.toeGap or TOP_GAP) or part.blank_edge_code!='1111'):
                raise ValueError('Проверьте положение планок и зазор над цоколем.')
        if feet.toeRear:
            lo=s.panel_thickness('left') if feet.left else 0
            hi=s.width-(s.panel_thickness('right') if feet.right else 0)
            verify('plinth-rear',edge+(lo+hi)/2,back+t/2)
        for side in ('left','right'):
            if feet.toeReturns not in (side,'both'):
                continue
            start=back+(t if feet.toeRear else 0)
            end=front if feet.toeSkipFront else front-feet.front+30+(t if feet.toeJoint=='sides' else 0)
            verify('plinth-return-'+side,edge+(t/2 if side=='left' else s.width-t/2),(start+end)/2)


def validate_row_plinths(items):
    validate_perimeter(items)
    if not any(it.blank_plinth_notch or (it.assistant_carcass and it.assistant_carcass.row
                                         and it.assistant_carcass.row.plinth) for it in items):
        return
    parts={i.item_id:i for i in items}
    groups={}
    boards=[]
    actual=set()
    expected=set()
    for it in items:
        m=it.assistant_carcass
        mode=m.row.plinth if m and m.row else None
        if it.blank_plinth_notch:
            require(mode=='shared')
            actual.add(it.item_id)
        if not mode:
            continue
        s=m.spec
        require(not (s.kitchenModel or s.coupeMS161 or s.desk) and s.recipe in ('shelves','divided'))
        if mode=='separate':
            require(not it.blank_plinth_run)
            continue
        require(s.feet and s.feet.article in PLINTH_FEET and not it.blank_plinth_joint and not s.feet.toeSkipFront
                and s.feet.toeMode not in ('sections','none'))
        require(groups.setdefault(m.group_id,m)==m)
        if it.item_id==str(m.group_id)+':plinth':
            boards.append(it)
    if not groups:
        return
    covered=set()
    ends={}
    for board in boards:
        m=board.assistant_carcass
        ids=board.blank_plinth_run or [m.group_id]
        if sheet:=(m.row.sheets or {}).get('toe'):
            require(sheet.contains(board,m.row.plinthLimit or 2780))
        require(board.width<=(m.row.plinthLimit or 2780) and board.blank_edge_code=='1111' and
                board.blank_axis=='back' and not board.blank_machining)
        x,z=local(board)
        cursor=x-board.width/2
        for index,ident in enumerate(ids):
            group=groups.get(ident)
            require(group and group.row.plinthGroup==m.row.plinthGroup and ident not in covered)
            require((group.row.sheets or {}).get('toe')==(m.row.sheets or {}).get('toe'))
            require(not group.row.breakAfter or index==len(ids)-1)
            require(board.width <= (group.row.plinthLimit or 2780))
            covered.add(ident)
            s=group.spec
            t=s.thickness
            height=s.feet.height
            gap=s.feet.toeGap or TOP_GAP
            require(board.depth==t and board.height==height-gap and
                    board.elevation_mm==group.position.elevation_mm and board.rotation==group.position.rotation)
            start=cursor
            for sign,key in ((1,'left'),(-1,'right')):
                post=parts.get(str(ident)+':'+key)
                require(post and post.assistant_carcass==group and post.blank_axis=='side'
                        and post.rotation==board.rotation)
                px,pz=local(post)
                edge=px-sign*post.width/2
                front=pz+post.depth/2
                require(abs(front-(z-t/2)-(s.feet.front-30))<.001)
                side=getattr(s.surround,key,None)
                floor=getattr(s.feet,key)=='side'
                if floor:
                    require(post.elevation_mm==board.elevation_mm)
                extra=(18 if side.kind=='end' else side.width) if (
                    not floor and side and side.start=='plinth' and s.overallWidth is not None) else 0
                side_return=s.feet.toeJoint=='sides' and s.feet.toeReturns in ('both',key)
                offset=t if floor or side_return else -extra
                if post.blank_plinth_notch:
                    n=post.blank_plinth_notch
                    require(floor and not side and not post.blank_ceiling_step and not post.blank_lamination and
                            not post.blank_vent and n.depth==s.feet.front-30+REAR_GAP and n.depth<post.depth and
                            n.height==height and n.height<post.height and n.radius==RADIUS and post.width==t)
                    # The rear top corner must clear the concave arc, including the 1 mm and 3 mm allowances.
                    require((RADIUS-REAR_GAP)**2+max(0,RADIUS-gap)**2<=RADIUS**2)
                    require(all(op.edge=='x0' and (op.offset or 0)+op.width<=post.depth-n.depth
                                for op in post.blank_machining or ()))
                    offset=0
                at=round(edge+sign*offset,3)
                boundary=(m.row.plinthGroup,board.rotation,z,board.elevation_mm,board.height,t,
                          board.body_variant_id,board.blank_edge_thickness_mm,at)
                require((boundary,sign) not in ends)
                ends[boundary,sign]=(post,floor,side,ident)
                if key=='left':
                    require(abs(at-cursor)<.001)
                    left=edge
                else:
                    require(abs(edge-left-s.width)<.001 and at>start)
                    cursor=at
        require(abs(cursor-x-board.width/2)<.001)
    require(covered==set(groups))
    for (boundary,sign),(post,floor,trim,ident) in ends.items():
        neighbour=ends.get((boundary,-sign))
        if floor and neighbour and ident!=neighbour[3] and not trim and not neighbour[2]:
            expected.add(post.item_id)
    require(actual==expected)
