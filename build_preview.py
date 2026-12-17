import base64
site=open('dist/geoace-redesign.html','rb').read()
t=open('src/preview.html').read()
assert t.count('/*SITE_B64*/')==1
open('dist/geoace-prototype-preview.html','w').write(t.replace('/*SITE_B64*/',base64.b64encode(site).decode()))
print('ok')
