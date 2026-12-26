"""Versioned browser builds. No application data or directory mounts."""
import json
from pathlib import Path
import re

from fastapi import Request, Response
from fastapi.responses import FileResponse

PREFIX = '/account/planner/'
TYPES = {'.js': 'application/javascript', '.mjs': 'application/javascript',
         '.css': 'text/css', '.json': 'application/json',
         '.jpg': 'image/jpeg', '.webp': 'image/webp'}


def install_build(api, directory, csp):
    manifest = directory / 'manifest.json'
    if not manifest.is_file():
        return lambda name, html: html
    build = json.loads(manifest.read_text(encoding='utf-8'))
    allowed = frozenset(build['files'])
    for filename in allowed:
        if not (re.fullmatch(r'mf-build-[a-z0-9-]+-[A-Za-z0-9]{8,16}\.(?:m?js|css|json|jpg|webp)', filename)
                and (directory / filename).is_file()):
            raise ValueError(f'Invalid constructor asset {filename}')

    @api.get('/account/planner/mf-build-{asset}', include_in_schema=False)
    def asset_file(request: Request, asset: str):
        filename = 'mf-build-' + asset
        if filename not in allowed:
            return Response(status_code=404)
        request.state.versioned_planner_asset = True
        return FileResponse(directory / filename, media_type=TYPES[Path(filename).suffix],
                            headers={'Content-Security-Policy': csp,
                                     'Cache-Control': 'public, max-age=31536000, immutable'})

    def url(key):
        return PREFIX + build[key]

    modules = [PREFIX + file for file in build['preload']]
    shell = [url(key) for key in ('boot', 'styles', 'core', 'studio')] + modules
    hints = ''.join(f'<link rel="modulepreload" href="{src}">' for src in modules)
    tags = f"""<link rel="stylesheet" href="{url('styles')}">
{hints}
<script defer src="{url('core')}"></script>
<script type="module" src="{url('native')}"></script>
<script defer src="/account/catalogue-drilling.js"></script>
<script defer data-account src="{url('studio')}"></script>
<script type="module" src="{url('editor')}"></script>"""

    def render(name, html):
        if name == 'constructor-next.html':
            start = html.index('<template id="constructor-assets">') + len('<template id="constructor-assets">')
            end = html.index('</template>', start)
            return html[:start].replace('/account/constructor-boot.js', url('boot')) + tags + html[end:]
        if name == 'index.html':
            meta = f'<meta name="planner-assets" content="{" ".join(shell)}">'
            return html.replace('</head>', meta + '</head>', 1)
        return html
    return render
