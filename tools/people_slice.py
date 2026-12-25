"""사람 시트 한 장(2304x1728)을 잘라 40x56 칸 16개 + 64x32 시체로 만든다. build_people.py 가 쓴다."""
import cv2, numpy as np, sys, json
S=6; FW,FH=40,56; CW,CH=64,32
def load(f):
    im=cv2.imread(f)[:,:,::-1].copy()
    small=cv2.resize(im,(144,108),interpolation=cv2.INTER_AREA)
    bg=cv2.resize(cv2.medianBlur(small,21),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_LINEAR)
    d=np.abs(im.astype(np.int16)-bg.astype(np.int16)).max(2)
    m=(d>8).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
    # fill holes
    ff=m.copy(); h,w=m.shape; mk=np.zeros((h+2,w+2),np.uint8)
    cv2.floodFill(ff,mk,(0,0),2)
    m=np.where(ff==2,0,1).astype(np.uint8)
    n,lab,st,cen=cv2.connectedComponentsWithStats(m,8)
    comps=[(i,st[i]) for i in range(1,n) if st[i][4]>1500 and st[i][0]<2000]
    keep=np.isin(lab,[i for i,_ in comps]).astype(np.uint8)
    return im,keep,[s for _,s in comps]
def down(im,mask,x0,y0,w,h):
    H,W=mask.shape
    pad=lambda a: np.pad(a,((max(0,-y0),max(0,y0+h-H)),(max(0,-x0),max(0,x0+w-W)))+((0,0),)*(a.ndim-2))
    xi,yi=max(0,x0),max(0,y0)
    c=im[yi:y0+h,xi:x0+w]; a=mask[yi:y0+h,xi:x0+w]
    c=pad(c) if c.shape[:2]!=(h,w) else c; a=pad(a) if a.shape!=(h,w) else a
    c=c.reshape(h//S,S,w//S,S,3).astype(np.float32); a=a.reshape(h//S,S,w//S,S).astype(np.float32)
    al=a.mean((1,3))
    col=(c*a[...,None]).sum((1,3))/np.maximum(a.sum((1,3)),1e-3)[...,None]
    out=np.zeros((h//S,w//S,4),np.uint8)
    out[...,:3]=np.clip(col,0,255); out[...,3]=(al>=0.45)*255
    return out
def slice_sheet(f):
    im,mask,comps=load(f)
    body=[s for s in comps if s[1]<1420 and s[4]>8000]; corpse=[s for s in comps if s[1]>=1420]
    assert len(body)==16 and len(corpse)>=1,(f,len(body),len(corpse))
    body.sort(key=lambda s:(s[1]//200, s[0]))
    rows=[sorted(body[r*4:(r+1)*4],key=lambda s:s[0]) for r in range(4)]
    colx=[np.mean([rows[r][c][0]+rows[r][c][2]/2 for r in (0,3)]) for c in range(4)]
    frames=np.zeros((4,4,FH,FW,4),np.uint8)
    for r in range(4):
        base=max(s[1]+s[3] for s in rows[r])
        for c in range(4):
            x0=int(round(colx[c]-FW*S/2)); y0=int(base-(FH-2)*S)
            frames[r,c]=down(im,mask,x0,y0,FW*S,FH*S)
    X0=min(s[0] for s in corpse); X1=max(s[0]+s[2] for s in corpse)
    Y0=min(s[1] for s in corpse); Y1=max(s[1]+s[3] for s in corpse)
    x0=int((X0+X1)/2-CW*S/2); y0=int((Y0+Y1)/2-CH*S/2)
    cor=down(im,mask,x0,y0,CW*S,CH*S)
    return frames,cor
if __name__=='__main__':
    fr,co=slice_sheet(sys.argv[1])
    sheet=np.zeros((4*FH,4*FW,4),np.uint8)
    for r in range(4):
        for c in range(4): sheet[r*FH:(r+1)*FH,c*FW:(c+1)*FW]=fr[r,c]
    cv2.imwrite('test.png',cv2.cvtColor(sheet,cv2.COLOR_RGBA2BGRA))
    cv2.imwrite('testc.png',cv2.cvtColor(co,cv2.COLOR_RGBA2BGRA))
