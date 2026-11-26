import os,json,random,numpy as np
os.environ['TF_USE_LEGACY_KERAS']='1';os.environ['TF_CPP_MIN_LOG_LEVEL']='2'
import tensorflow as tf, tf_keras as keras
from PIL import Image,ImageEnhance
random.seed(0);np.random.seed(0);tf.random.set_seed(0)
LABELS=['Coke can or bottle','Other drink','Nothing']
L={'coke':0,'other':1,'nothing':2}
ds=json.load(open('dataset.json'))
def _base():
    return keras.applications.MobileNet(input_shape=(224,224,3),alpha=0.5,include_top=False,weights='weights/mobilenet_5_0_224_tf_no_top.h5',pooling='avg')
base=None
def load(p,aug):
    im=Image.open(p).convert('RGB');w,h=im.size;s=min(w,h)
    if aug:
        k=random.uniform(.7,1.0);ss=int(s*k);x=random.randint(0,w-ss);y=random.randint(0,h-ss);im=im.crop((x,y,x+ss,y+ss))
        if random.random()<.5:im=im.transpose(Image.FLIP_LEFT_RIGHT)
        im=im.rotate(random.uniform(-15,15),resample=Image.BILINEAR)
        im=ImageEnhance.Brightness(im).enhance(random.uniform(.6,1.35));im=ImageEnhance.Contrast(im).enhance(random.uniform(.7,1.3));im=ImageEnhance.Color(im).enhance(random.uniform(.7,1.3))
    else:
        im=im.crop(((w-s)//2,(h-s)//2,(w-s)//2+s,(h-s)//2+s))
    return np.asarray(im.resize((224,224),Image.BILINEAR),dtype=np.float32)/127.5-1
def feats(items,aug,copies=1):
    X=[];Y=[];G=[]
    for c in range(copies):
        batch=[];lab=[]
        for d in items:
            batch.append(load(d['path'],aug));lab.append(L[d['label']])
            if len(batch)==64:X.append(base.predict(np.stack(batch),verbose=0));batch=[]
        if batch:X.append(base.predict(np.stack(batch),verbose=0))
        Y+=lab;G+=[d['src'] for d in items]
    return np.concatenate(X),np.array(Y),G
if __name__=='__main__':
    tr=[d for d in ds if d['split']=='train'];te=[d for d in ds if d['split']=='test']
    base=_base();base.trainable=False
    Xtr,Ytr,_=feats(tr,True,copies=5);Xte,Yte,Gte=feats(te,False)
    np.savez('feats.npz',Xtr=Xtr,Ytr=Ytr,Xte=Xte,Yte=Yte)
    cw={k:len(Ytr)/(3*np.sum(Ytr==k)) for k in range(3)}
    head=keras.Sequential([keras.layers.Input((Xtr.shape[1],)),keras.layers.Dense(100,activation='relu'),keras.layers.Dropout(.4),keras.layers.Dense(3,activation='softmax')])
    head.compile(keras.optimizers.Adam(1e-3),'sparse_categorical_crossentropy',['accuracy'])
    head.fit(Xtr,Ytr,epochs=40,batch_size=64,class_weight=cw,verbose=0,validation_data=(Xte,Yte))
    P=head.predict(Xte,verbose=0);pred=P.argmax(1)
    from sklearn.metrics import confusion_matrix,classification_report
    rep=classification_report(Yte,pred,target_names=LABELS,digits=3,output_dict=True)
    print(classification_report(Yte,pred,target_names=LABELS,digits=3))
    cm=confusion_matrix(Yte,pred);print(cm)
    src={}
    for g,y,p in zip(Gte,Yte,pred):src.setdefault(g+'/'+LABELS[y],[]).append(int(y==p))
    srcacc={k:(round(float(np.mean(v)),3),len(v)) for k,v in src.items()};print(srcacc)
    # full model: MobileNet + head, as Teachable Machine exports it
    inp=keras.layers.Input((224,224,3));x=base(inp,training=False);out=head(x)
    full=keras.Model(inp,out)
    full.save('drinknn_cnn.h5')
    json.dump({'labels':LABELS,'report':rep,'confusion':cm.tolist(),'by_source':srcacc,'n_train':len(tr),'n_test':len(te)},open('cnn_results.json','w'),indent=1)
