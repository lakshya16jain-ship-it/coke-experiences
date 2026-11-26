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
def run(P,robust,idx=None):
    idx=range(len(rows)) if idx is None else idx
    out=[detect(F[rows[i]['filename']],P,robust) for i in idx]
    return np.array([o is not None for o in out]),np.array([o[0] if o else 0 for o in out]),out

res={}
for robust in (False,True):
    pred,score,_=run(APP,robust)
    p,r,f1,_=precision_recall_fscore_support(y,pred,average='binary',zero_division=0)
    fpr_by={c:float(pred[cat==c].mean()) for c in sorted(set(cat)) if c!='can_opening'}
    top=sorted(fpr_by.items(),key=lambda x:-x[1])[:6]
    res['app_robust' if robust else 'app']=dict(precision=p,recall=r,f1=f1,fpr=float(pred[~y].mean()),auc=roc_auc_score(y,score),ap=average_precision_score(y,score),flagged=int(pred.sum()),top_fp=top)
    print('robust' if robust else 'as-is',json.dumps(res['app_robust' if robust else 'app'],default=float)[:600])

# Cross-validated threshold tuning (leave-one-fold-out), robust floor
grid=dict(lev=[12,18,24],hf=[0.8,1.2],zcr=[0.18,0.3],on=[8,14,20],dmin=[0.03,0.06],dmax=[0.6,1.0,1.6])
keys=list(grid); combos=[dict(zip(keys,v)) for v in itertools.product(*[grid[k] for k in keys])]
print('combos',len(combos),flush=True)
# precompute predictions for each combo over all clips (cache)
cache={}
for ci,P in enumerate(combos):
    pred,score,_=run(P,True); cache[ci]=pred
cv_pred=np.zeros(len(rows),bool); chosen=[]
for fo in range(1,6):
    tr=fold!=fo; best=None
    for ci in cache:
        p,r,f1,_=precision_recall_fscore_support(y[tr],cache[ci][tr],average='binary',zero_division=0)
        if best is None or f1>best[0]: best=(f1,ci)
    chosen.append(combos[best[1]]); cv_pred[fold==fo]=cache[best[1]][fold==fo]
p,r,f1,_=precision_recall_fscore_support(y,cv_pred,average='binary',zero_division=0)
res['dsp_cv']=dict(precision=p,recall=r,f1=f1,fpr=float(cv_pred[~y].mean()),chosen=chosen)
print('dsp cv',p,r,f1,float(cv_pred[~y].mean()),chosen[0],flush=True)
# final tuned params on all data (for app)
allbest=max(cache,key=lambda ci:precision_recall_fscore_support(y,cache[ci],average='binary',zero_division=0)[2])
res['dsp_all_params']=combos[allbest]
fpr_by={c:float(cache[allbest][cat==c].mean()) for c in sorted(set(cat)) if c!='can_opening'}
res['dsp_all_top_fp']=sorted(fpr_by.items(),key=lambda x:-x[1])[:6]

# Learned baseline: log-mel summary features + detector features, LOFO CV
def feats(fn):
    f=F[fn]; lm=f['lm']; d=lm[1:]-lm[:-1]
    det=detect(f,APP,True)
    dv=[det[0],det[2],det[3]] if det else [0,0,0]
    # peak onset frame features
    return np.concatenate([lm.mean(0),lm.std(0),lm.max(0),np.abs(d).mean(0),np.percentile(np.abs(d).max(1),[50,90,99]),dv])
X=np.array([feats(r['filename']) for r in rows])
for name,mk in [('logreg',lambda:make_pipeline(StandardScaler(),LogisticRegression(C=0.5,class_weight='balanced',max_iter=3000))),
                ('gbdt',lambda:HistGradientBoostingClassifier(max_iter=300,learning_rate=0.05,class_weight='balanced'))]:
    prob=np.zeros(len(rows))
    for fo in range(1,6):
        tr=fold!=fo; m=mk(); m.fit(X[tr],y[tr]); prob[fold==fo]=m.predict_proba(X[fold==fo])[:,1]
    pred=prob>=0.5
    p,r,f1,_=precision_recall_fscore_support(y,pred,average='binary',zero_division=0)
    fpr_by={c:float(pred[cat==c].mean()) for c in sorted(set(cat)) if c!='can_opening'}
    res[name]=dict(precision=p,recall=r,f1=f1,fpr=float(pred[~y].mean()),auc=roc_auc_score(y,prob),ap=average_precision_score(y,prob),top_fp=sorted(fpr_by.items(),key=lambda x:-x[1])[:5])
    np.save(f'prob_{name}.npy',prob)
    print(name,json.dumps(res[name],default=float)[:500],flush=True)
json.dump(res,open('results.json','w'),default=float,indent=1)
