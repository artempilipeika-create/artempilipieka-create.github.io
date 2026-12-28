"""Deterministic guillotine estimate, not an optimal or actual BAZIS cut plan.

Sort: decreasing area/long side/short side, then detail ID and copy index.
Placement: earliest sheet, smallest fitting rectangle area, y/x, no-rotation tie.
Split: vertical full rectangle, then horizontal across the placed strip.
Only explicit grain=none permits rotation. Coordinates are usable-field coordinates.
"""
from decimal import Decimal
from .calculation_math import dec,plain,hash_value

VERSION='guillotine-vertical-first-decimal-v1'

class PlacementError(ValueError): pass

def _matched_sets(parts,k):
    """Reserve each complete rectangular grid as a single indivisible blank."""
    groups={};loose=[];layouts={}
    for p in parts:
        grid=p.get('grain_grid')
        if not grid:
            loose.append(p)
        else:
            groups.setdefault(grid['id'],[]).append(p)
    if not groups:
        return loose,layouts
    if len({p['detail_id'] for p in parts})!=len(parts):
        raise PlacementError('GRAIN_GROUP_DUPLICATE_ID')
    for group,items in groups.items():
        base=items[0]['grain_grid']
        grain=items[0]['grain']
        nx,ny=base['cols'],base['rows']
        horizontal=grain=='width'
        if not horizontal:
            nx,ny=ny,nx
        if grain not in ('length','width') or not (2<=nx*ny<=64) or len(items)!=nx*ny:
            raise PlacementError('GRAIN_GROUP_INCOMPLETE')
        cells={};lengths={};widths={}
        for p in items:
            g=p['grain_grid']
            if (g['cols']!=base['cols'] or g['rows']!=base['rows'] or p['grain']!=grain
                    or p['qty']!=1 or horizontal and not p['rotation']):
                raise PlacementError('GRAIN_GROUP_CONFLICT')
            i,j=(g['col'],g['row']) if horizontal else (g['row'],g['col'])
            l,w=dec(p['length']),dec(p['width'])
            if horizontal:
                l,w=w,l
            if (not 0<=i<nx or not 0<=j<ny or min(l,w)<=0 or (i,j) in cells or
                    lengths.setdefault(i,l)!=l or widths.setdefault(j,w)!=w):
                raise PlacementError('GRAIN_GROUP_GRID_CONFLICT')
            cells[i,j]=p['detail_id']
        ident=cells[0,0]
        length=sum(lengths.values())+k*(nx-1)
        width=sum(widths.values())+k*(ny-1)
        loose.append(dict(detail_id=ident,qty=1,length=length,width=width,rotation=False,grain='length'))
        layouts[ident]=(group,cells,lengths,widths,horizontal)
    return loose,layouts

def _split_set(layout,x,y,sheet,placements,segments,k,cut_by_detail):
    group,cells,lengths,widths,rotated=layout
    total=sum(widths.values())+k*(len(widths)-1)
    def cut(ident,axis,x,y,distance):
        segments.append(dict(sheet=sheet,axis=axis,x=x,y=y,length_mm=distance,
                             kind='nesting',kerf_mm=k))
        if cut_by_detail is not None:
            cut_by_detail[ident]=cut_by_detail.get(ident,0)+distance/1000
    for i in range(len(lengths)):
        l=lengths[i];v=y
        if i+1<len(lengths):
            cut(cells[i,0],'Y',x+l,y,total)
        for j in range(len(widths)):
            w=widths[j];ident=cells[i,j]
            placements.append(dict(detail_id=ident,copy=0,x=x,y=v,length=l,width=w,
                                   rotated=rotated,grain_group=group))
            if j+1<len(widths):
                cut(ident,'X',x,v+w,l)
            v+=w+k
        x+=l+k

def estimate(sheet,parts,settings,*,cut_by_detail=None,include_offcuts=False):
    k=dec(settings['kerf_mm']);sl=dec(sheet['length']);sw=dec(sheet['width'])
    ul=sl-dec(settings['trim_left_mm'])-dec(settings['trim_right_mm'])
    uw=sw-dec(settings['trim_top_mm'])-dec(settings['trim_bottom_mm'])
    if min(ul,uw)<=0: raise PlacementError('NONPOSITIVE_USABLE_FIELD')
    expanded=[]
    original=parts
    if not isinstance(parts,(list,tuple)):
        original=list(parts)
    parts,layouts=_matched_sets(original,k)
    for p in parts:
        l,w=dec(p['length']),dec(p['width']);q=p['qty']
        if min(l,w)<=0 or type(q) is not int or not 1<=q<=5000: raise PlacementError('INVALID_DIMENSIONS_OR_QTY')
        if p['grain'] not in {'none','length','width'}: raise PlacementError('GRAIN_CONFIRMATION_REQUIRED')
        if p['grain']=='width':
            # Explicit model: width grain aligns W to the sheet length axis; never infer from rotation.
            if not p['rotation']: raise PlacementError('GRAIN_ROTATION_CONFLICT')
            l,w=w,l
        alternatives=[(l,w,p['grain']=='width')]
        if p['rotation'] and p['grain']=='none' and l!=w: alternatives.append((w,l,True))
        if not any(a<=ul and b<=uw for a,b,_ in alternatives): raise PlacementError('DETAIL_EXCEEDS_USABLE_FIELD')
        for copy in range(q): expanded.append((p['detail_id'],copy,l,w,alternatives))
    if not expanded: raise PlacementError('NO_PARTS')
    if len(expanded)>10000: raise PlacementError('ESTIMATE_LIMIT_EXCEEDED')
    expanded.sort(key=lambda p:(-p[2]*p[3],-max(p[2],p[3]),-min(p[2],p[3]),p[0],p[1]))
    sheets=[];segments=[]
    for ident,copy,l,w,orientations in expanded:
        options=[]
        for si,s in enumerate(sheets):
            for ri,r in enumerate(s['free']):
                x,y,a,b=r
                for pl,pw,rotated in orientations:
                    if pl<=a and pw<=b: options.append(((si,a*b,y,x,rotated,ri),ri,r,pl,pw,rotated))
        if not options:
            sheets.append({'free':[(Decimal(0),Decimal(0),ul,uw)],'placements':[]})
            si=len(sheets)-1
            pl,pw,rotated=next(o for o in orientations if o[0]<=ul and o[1]<=uw)
            options=[((si,ul*uw,Decimal(0),Decimal(0),rotated,0),0,(Decimal(0),Decimal(0),ul,uw),pl,pw,rotated)]
        key,ri,r,pl,pw,rotated=min(options,key=lambda o:o[0]);si=key[0];s=sheets[si]
        x,y,a,b=r;s['free'].pop(ri)
        if ident not in layouts:
            s['placements'].append({'detail_id':ident,'copy':copy,'x':x,'y':y,'length':pl,'width':pw,'rotated':rotated})
        if cut_by_detail is not None:
            length=(b if pl<a else 0)+(pl if pw<b else 0)
            cut_by_detail[ident]=cut_by_detail.get(ident,0)+length/1000
        if pl<a:
            segments.append({'sheet':si+1,'axis':'Y','x':x+pl,'y':y,'length_mm':b,'kind':'nesting','kerf_mm':k})
            if a-pl-k>0: s['free'].append((x+pl+k,y,a-pl-k,b))
        if pw<b:
            segments.append({'sheet':si+1,'axis':'X','x':x,'y':y+pw,'length_mm':pl,'kind':'nesting','kerf_mm':k})
            if b-pw-k>0: s['free'].append((x,y+pw+k,pl,b-pw-k))
        if ident in layouts:
            _split_set(layouts[ident],x,y,si+1,s['placements'],segments,k,cut_by_detail)
    area=sum((p[2]*p[3] for p in expanded),Decimal(0))
    plan=plain({'estimator_version':VERSION,'label':'Расчётное количество листов','optimality_proven':False,
        'sheet':sheet,'usable_length':ul,'usable_width':uw,'kerf_mm':k,'estimated_sheet_count':len(sheets),
        'area_lower_bound':int((area/(ul*uw)).to_integral_value(rounding='ROUND_CEILING')),
        'sheets':[{'sheet':i+1,'placements':s['placements']} for i,s in enumerate(sheets)],
        'cut_segments':segments,'cut_metres':sum((s['length_mm'] for s in segments),Decimal(0))/1000,
        'trim_billing':'excluded_from_nesting_segments; NC-09 until approved policy',
        'trim':{key:settings[key] for key in ('trim_left_mm','trim_right_mm','trim_top_mm','trim_bottom_mm')}})
    if include_offcuts:
        plan['offcuts']=plain([{'sheet':i, 'x':x, 'y':y, 'length':length, 'width':width}
                               for i,s in enumerate(sheets,1) for x,y,length,width in s['free']])
    if layouts:
        net=sum(dec(p['length'])*dec(p['width'])*p['qty'] for p in original)
        plan['grain_reserve_mm2']=plain(area-net)
        plan['grain_group_count']=len(layouts)
        if sum(p['qty'] for p in original)>10000:raise PlacementError('ESTIMATE_LIMIT_EXCEEDED')
    plan['plan_hash']=hash_value(plan);return plan
