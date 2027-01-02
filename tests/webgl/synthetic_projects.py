"""Browser-only project persistence. No request handled here reaches staging."""
import json
from uuid import uuid4

class SyntheticProjects:
    def __init__(self):self.projects={};self.writes=0;self.covers={}

    def route(self,route,path):
        base='/api/v2/3d-projects';req=route.request;method=req.method
        if path.startswith('/api/v2/activity/') and method=='POST':
            route.fulfill(status=204)
            return True
        if path.startswith(base+'/') and path.endswith('/cover'):
            pid=path[len(base)+1:-len('/cover')]
            if pid not in self.projects:return False
            row=self.projects[pid]
            if method=='POST':
                from backend.v2.project_covers import Snapshot, clean_image
                frame=Snapshot.model_validate_json(req.post_data)
                if frame.version!=row['version']:
                    route.fulfill(status=409,json={'detail':{'code':'PROJECT_3D_VERSION_CONFLICT'}})
                    return True
                assert row['scene']['items']
                self.covers[pid]=(frame.version,clean_image(frame.preview),
                                  clean_image(frame.alternate) if frame.alternate else None)
                route.fulfill(status=204)
                return True
            if method=='GET' and pid in self.covers:
                version,preview,alternate=self.covers[pid]
                assert version==row['version']
                route.fulfill(content_type='image/jpeg',body=alternate if 'alternate=true' in req.url else preview)
                return True
            return False
        if path in ('/api/v2/3d-estimates/preview', '/api/v2/3d-estimates/client-preview') and method=='POST':
            from backend.v2.three_d_api import Scene
            from backend.v2.wardrobe_estimate import calculate, customer_totals, project_prices
            payload=Scene.model_validate_json(req.post_data).model_dump(mode='json')
            result=calculate(payload)
            prices=project_prices(customer_totals(result))
            if path.endswith('/client-preview'):
                result={'total':prices['with_hardware'], 'complete':prices['complete']}
            else:
                result['project_prices']=prices
        elif path==base and method=='GET':
            rows=list(self.projects.values())
            if 'summary=true' in req.url:
                rows=[{**{k:v for k,v in row.items() if k!='scene'},
                       'has_items':bool(row['scene']['items'])} for row in rows]
                if 'desk=true' in req.url:
                    for row in rows:
                        cover=self.covers.get(row['project_id'])
                        if cover and cover[0]==row['version']:
                            row['cover']={'ready':True,'preset':'auto','alternate':bool(cover[2]),'favorite':False}
            result={'items':rows}
        elif path==base and method=='POST':
            data=json.loads(req.post_data);pid=str(uuid4())
            result={**data,'project_id':pid,'version':1};self.projects[pid]=result;self.writes+=1
        elif path.startswith(base+'/') and path.removeprefix(base+'/') in self.projects:
            pid=path.removeprefix(base+'/')
            if method=='GET':result=self.projects[pid]
            elif method=='PATCH':
                result={**self.projects[pid],**json.loads(req.post_data),'version':self.projects[pid]['version']+1}
                self.projects[pid]=result;self.writes+=1
            else:return False
        else:return False
        route.fulfill(status=201 if method=='POST' else 200,content_type='application/json',body=json.dumps(result))
        return True
