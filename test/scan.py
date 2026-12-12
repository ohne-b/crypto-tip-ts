import sys,json,base64,io,os,collections
from PIL import Image
from pathlib import Path
import xml.etree.ElementTree as ET
import zxingcpp
out=Path(__file__).resolve().parent/'whole-output'
def image(raw):
    return Image.open(io.BytesIO(base64.b64decode(raw))).convert('RGB')
def read(im):
    return [b.bytes for b in sorted(zxingcpp.read_barcodes(im,formats=zxingcpp.BarcodeFormat.QRCode),key=lambda b:b.position.top_left.y)]
files=collections.Counter()
counts=collections.Counter()
miss=collections.Counter()
fail=[]
for line in sys.stdin:
    r=json.loads(line)
    filename=r['name']+'-'+r['engine']
    full=image(r['png'])
    assert full.size==(r['width'],r['height'])
    expected=[s.encode('utf-8') for s in r['expected']]
    actual=read(full)
    files[r['engine']]+=1
    def verify(case,wants,observed,source):
        counts[case]+=len(wants)
        if wants!=observed:
            good=sum(1 for item in wants if item in observed)
            miss[case]+=max(1,len(wants)-good)
            fail.append([filename,case,r['label'],len(wants),len(observed),good])
            source.save(out/(filename+'-'+case+'-miss.png'))
    verify('whole',expected,actual,full)
    for i,box in enumerate(r['boxes']):
        left,top,sz=box['x'],box['y'],box['size']
        assert left>=0 and top>=0 and left+sz<=full.width and top+sz<=full.height
        cropped=full.crop((int(left),int(top),int(left+sz+0.999),int(top+sz+0.999)))
        verify('crop',[expected[i]],read(cropped),cropped)
        alone=image(r['singles'][i])
        assert alone.size==(sz,sz)
        verify('isolated',[expected[i]],read(alone),alone)
for svg in out.glob('*.svg'): ET.parse(svg)
print(files,counts,miss)
for issue in fail[:40]: print(issue)
if not files or fail: sys.exit(1)
