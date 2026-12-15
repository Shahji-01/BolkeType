"""Build the dependency-free companion extension offline."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
src = root / 'apps' / 'vscode'
pkg = json.loads((src / 'package.json').read_text(encoding='utf-8'))
folder = 'vercel-extension' if '--vercel' in sys.argv else pkg['version']
out = root / 'release' / folder / f"Byte-Developer-{pkg['version']}.vsix"
out.parent.mkdir(exist_ok=True, parents=True)
manifest = f"""<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata><Identity Language="en-US" Id="{pkg['name']}" Version="{pkg['version']}" Publisher="{pkg['publisher']}"/>
<DisplayName>{pkg['displayName']}</DisplayName><Description xml:space="preserve">{pkg['description']}</Description>
<Properties><Property Id="Microsoft.VisualStudio.Code.Engine" Value="{pkg['engines']['vscode']}"/></Properties></Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/>
<Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets>
</PackageManifest>"""
types = """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="json" ContentType="application/json"/><Default Extension="cjs" ContentType="application/javascript"/>
<Default Extension="vsixmanifest" ContentType="text/xml"/></Types>"""
with ZipFile(out, 'w', ZIP_DEFLATED) as z:
    z.writestr('extension.vsixmanifest', manifest)
    z.writestr('[Content_Types].xml', types)
    for filename in ('package.json', 'extension.cjs'):
        z.write(src / filename, 'extension/' + filename)
print(out)
