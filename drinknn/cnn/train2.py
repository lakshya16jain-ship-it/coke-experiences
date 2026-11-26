import os,json,random,numpy as np,math
os.environ['TF_USE_LEGACY_KERAS']='1';os.environ['TF_CPP_MIN_LOG_LEVEL']='2'
import tensorflow as tf, tf_keras as keras
from PIL import Image,ImageEnhance
from train import load,LABELS,L  # reuse loader (train.py guarded below)
random.seed(1);np.random.seed(1);tf.random.set_seed(1)
ds=json.load(open('dataset.json'))
tr=[d for d in ds if d['split']=='train'];te=[d for d in ds if d['split']=='test']
# oversample Coke so each batch sees it often
tr_bal=tr+[d for d in tr if d['label']=='coke']*2
class Seq(keras.utils.Sequence):
    def __init__(s,items,aug,bs=32):s.items=list(items);s.aug=aug;s.bs=bs
    def __len__(s):return math.ceil(len(s.items)/s.bs)
    def on_epoch_end(s):
        if s.aug:random.shuffle(s.items)
    def __getitem__(s,i):
        b=s.items[i*s.bs:(i+1)*s.bs]
        return np.stack([load(d['path'],s.aug) for d in b]),np.array([L[d['label']] for d in b])
base=keras.applications.MobileNet(input_shape=(224,224,3),alpha=float(os.environ.get('ALPHA','0.5')),include_top=False,weights=os.environ.get('W','weights/mobilenet_5_0_224_tf_no_top.h5'),pooling='avg')
inp=keras.layers.Input((224,224,3));x=base(inp,training=False)
x=keras.layers.Dropout(.3)(x);x=keras.layers.Dense(100,activation='relu')(x);x=keras.layers.Dropout(.3)(x);out=keras.layers.Dense(3,activation='softmax')(x)
m=keras.Model(inp,out)
trs=Seq(tr_bal,True);tes=Seq(te,False,64)
base.trainable=False
m.compile(keras.optimizers.Adam(1e-3),'sparse_categorical_crossentropy',['accuracy'])
m.fit(trs,epochs=4,verbose=2,workers=4,use_multiprocessing=False)
# unfreeze the last two depthwise blocks (BatchNorm stays frozen)
base.trainable=True
for l in base.layers:
    l.trainable=('_12' in l.name or '_13' in l.name) and not isinstance(l,keras.layers.BatchNormalization)
m.compile(keras.optimizers.Adam(1e-4),'sparse_categorical_crossentropy',['accuracy'])
m.fit(trs,epochs=int(os.environ.get('EP','6')),verbose=2,workers=4)
P=m.predict(tes,verbose=0);pred=P.argmax(1);Yte=np.array([L[d['label']] for d in te])
from sklearn.metrics import confusion_matrix,classification_report
print(classification_report(Yte,pred,target_names=LABELS,digits=3));cm=confusion_matrix(Yte,pred);print(cm)
src={}
for d,y,p in zip(te,Yte,pred):src.setdefault(d['src']+'/'+LABELS[y],[]).append(int(y==p))
srcacc={k:(round(float(np.mean(v)),3),len(v)) for k,v in src.items()};print(srcacc)
m.save(os.environ.get('OUT','drinknn_cnn_ft.h5'))
json.dump({'labels':LABELS,'report':classification_report(Yte,pred,target_names=LABELS,digits=3,output_dict=True),'confusion':cm.tolist(),'by_source':srcacc,'n_train':len(tr),'n_test':len(te),'probs':P.tolist(),'y':Yte.tolist()},open(os.environ.get('RES','cnn_results_ft.json'),'w'))
