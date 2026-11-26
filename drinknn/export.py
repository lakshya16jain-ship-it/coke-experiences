import numpy as np, csv, json
from sklearn.ensemble import HistGradientBoostingClassifier
import evaluate_lib as L
rows=L.rows; y=L.y
X=np.array([L.feats(r['filename']) for r in rows])
m=HistGradientBoostingClassifier(max_iter=300,learning_rate=0.05,class_weight='balanced',random_state=0).fit(X,y)
trees=[]
for preds in m._predictors:
    t=preds[0]; n=t.nodes
    trees.append([[int(a['feature_idx']),float(a['num_threshold']),int(a['left']),int(a['right']),int(a['is_leaf']),float(a['value']),int(a['missing_go_to_left'])] for a in n])
base=float(np.ravel(m._baseline_prediction)[0])
def raw(x):
    s=base
    for tr in trees:
        i=0
        while not tr[i][4]:
            f,th,l,r,_,_,ml=tr[i]; v=x[f]
            i=(l if ml else r) if np.isnan(v) else (l if v<=th else r)
        s+=tr[i][5]
    return 1/(1+np.exp(-s))
pp=m.predict_proba(X[:50])[:,1]; mine=np.array([raw(x) for x in X[:50]])
print('max diff',np.abs(pp-mine).max(), 'ntrees',len(trees), 'nodes',sum(len(t) for t in trees))
json.dump({'base':base,'trees':trees,'nfeat':X.shape[1]},open('sound_model.json','w'),separators=(',',':'))
# parity fixtures: 4 clips (2 can, 2 other)
fx=[]
for fn in ['1-101404-A-34.wav','4-175025-A-34.wav','1-100032-A-0.wav','1-115545-A-48.wav']:
    i=[r['filename'] for r in rows].index(fn); fx.append({'fn':fn,'x':X[i].tolist(),'p':float(m.predict_proba(X[i:i+1])[0,1])})
json.dump(fx,open('fixtures.json','w'))
print([round(f['p'],3) for f in fx])
