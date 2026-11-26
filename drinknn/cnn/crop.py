import glob,os,random,json
from PIL import Image
random.seed(0)
S='data_src/';O='crops/'
names=['bottle-glass','bottle-plastic','cup-disposable','cup-handle','glass-mug','glass-normal','glass-wine','gym-bottle','tin-can']
for n in names+['jetson-coke','bg']:os.makedirs(O+n,exist_ok=True)
def crop(im,x,y,w,h,pad=0.12):
    W,H=im.size;cx,cy=x*W,y*H;s=max(w*W,h*H)*(1+pad)
    b=(int(cx-s/2),int(cy-s/2),int(cx+s/2),int(cy+s/2))
    return im.crop(b).resize((256,256),Image.BICUBIC)
cnt={}
def yolo(root,clsnames,tag):
    for lab in glob.glob(root+'/*/labels/*.txt'):
        imgs=glob.glob(lab.replace('/labels/','/images/').rsplit('.',1)[0]+'.*')
        if not imgs:continue
        try:im=Image.open(imgs[0]).convert('RGB')
        except Exception:continue
        W,H=im.size;boxes=[]
        for i,line in enumerate(open(lab)):
            p=line.split()
            if len(p)<5:continue
            k=int(p[0]);x,y,w,h=map(float,p[1:5])
            boxes.append((x,y,w,h))
            if w*W<40 or h*H<40:continue
            n=clsnames[k];cnt[n]=cnt.get(n,0)+1
            crop(im,x,y,w,h).save(f'{O}{n}/{tag}_{os.path.basename(lab)[:-4]}_{i}.jpg',quality=90)
        # one background patch per image that avoids every box
        if tag=='bev':
            for t in range(20):
                s=random.uniform(.25,.5);x0=random.uniform(0,1-s);y0=random.uniform(0,1-s*W/H if H>W else 1-s)
                bx=(x0,y0,x0+s,y0+s*W/H)
                if bx[3]>1:continue
                if all(bx[2]<x-w/2 or bx[0]>x+w/2 or bx[3]<y-h/2 or bx[1]>y+h/2 for x,y,w,h in boxes):
                    im.crop((int(bx[0]*W),int(bx[1]*H),int(bx[2]*W),int(bx[3]*H))).resize((256,256)).save(f'{O}bg/{os.path.basename(lab)[:-4]}.jpg',quality=90);cnt['bg']=cnt.get('bg',0)+1;break
yolo(S+'ai-beverage-detection-yolov8/Beverage',names,'bev')
yolo(S+'JetsonNano_ObjectDetection_YOLOv5/data',['jetson-coke'],'jet')
print(cnt)
