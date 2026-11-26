import numpy as np, csv, json, itertools
from sklearn.metrics import roc_auc_score, precision_recall_fscore_support, average_precision_score
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
rows=list(csv.DictReader(open('ESC-50/meta/esc50.csv')))
F=np.load('feats.npy',allow_pickle=True).item()
y=np.array([r['category']=='can_opening' for r in rows]); fold=np.array([int(r['fold']) for r in rows]); cat=np.array([r['category'] for r in rows])

def detect(f,P,robust):
    db,hf,z,t=f['db'],f['hf'],f['z'],f['t']
    if robust:
        live=db[db>-80]
        B=np.percentile(live,30) if len(live)>10 else -80.0
        B=max(B,-80.0)
    else:
        B=np.sort(db)[int(len(db)*.3)]
    best=None;K=len(db)
    for k in range(3,K):
        if db[k]<B+P['lev'] or hf[k]<P['hf'] or z[k]<P['zcr']: continue
        o=db[k]-min(db[k-3],db[k-2])
        if o<P['on']: continue
        j=k
        while j+1<K and db[j+1]>B+6 and hf[j+1]>0.5: j+=1
        d=t[j]-t[k]+0.02
        if d<P['dmin'] or d>P['dmax']: continue
        R=db[k:j+1].max()-B; s=R+4*hf[k]+o
        if best is None or s>best[0]: best=(s,float(t[k]),R,d)
    return best

APP=dict(lev=12,hf=0.8,zcr=0.18,on=8,dmin=0.06,dmax=1.6)
def feats(fn):
    f=F[fn]; lm=f['lm']; d=lm[1:]-lm[:-1]
    det=detect(f,APP,True)
    dv=[det[0],det[2],det[3]] if det else [0,0,0]
    # peak onset frame features
    return np.concatenate([lm.mean(0),lm.std(0),lm.max(0),np.abs(d).mean(0),np.percentile(np.abs(d).max(1),[50,90,99]),dv])
