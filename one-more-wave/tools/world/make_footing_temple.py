import sys,numpy as np
from scipy import ndimage as nd
from PIL import Image
S,O=sys.argv[1:3]; ID=sys.argv[3] if len(sys.argv)>3 else 'temple';    # <folder with z_pl/crop.png> <src/painted> [map id]
im=Image.open(S+'/z_pl/crop.png'); PP=180; U=8; W,H=64*U,26*U; pcs=[]
for i in range(8): c=im.crop((round((i-.5+.6)*PP),0,round((i+.5+.6)*PP),im.height)); a=np.asarray(c).copy(); lab,n=nd.label(nd.binary_dilation(a[...,3]>20,iterations=2)); k=1+np.argmax(nd.sum(a[...,3]>20,lab,range(1,n+1))); a[lab!=k]=0; a[...,:3]=(a[...,:3]*np.array([.86,.8,.72])).astype('u1'); c=Image.fromarray(a); pcs.append(c.crop(c.getbbox()))
out=Image.new('RGBA',(W*3,H))
# (piece, x from the middle, y of its foot, width) in art units; the lowest edge of the tower is y=20
SETS=[[(0,-19.5,-1,15),(6,19.5,-2.5,11),(2,14.5,1.5,11),(7,-13,2.5,8)],[(1,19,-1,15),(5,-19.5,-2.5,10),(7,-14,1.5,10),(2,13,2.6,8)],[(2,-20,-1.5,13),(1,18.5,-.5,14),(7,-13.5,2,9),(5,21,-5,7)]]
for k,s in enumerate(SETS):
    v=Image.new('RGBA',(W,H))
    for n,x,y,w in sorted(s,key=lambda i:i[2]): m=pcs[n]; m=m.resize((round(w*U),round(w*U*m.height/m.width)),Image.LANCZOS); v.alpha_composite(m,(max(0,min(W-m.width,round((32+x)*U-m.width/2))),max(0,min(H-m.height,round((20+y)*U-m.height*.72)))))
    out.paste(v,(W*k,0))
out.save(O+f'/foot_{ID}.webp',quality=86,method=6); b=Image.new('RGBA',out.size,(90,110,60,255)); b.alpha_composite(out); b.save(S+'/v.png')
