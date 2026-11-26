import glob,re,json,random,os,collections
random.seed(7)
def orig(f):
    b=f.split('/')[-1]
    return re.sub(r'_(jpg|jpeg|png|JPG)\.rf\..*','',b)
red=json.load(open('red_cands.json'))
coke_idx={1,2,3,4,7,8,10,13,15,17,18,22,23,25,26,27,28,29,32,37,38,41,43,44,45,46,48,49,50,52,53,54,55}
coke_orig={orig(red[i]) for i in coke_idx}
items=[]  # (path,label,group,source)
def add(p,l,src):items.append((p,l,src+':'+orig(p),src))
S='data_src/'
for f in glob.glob('crops/jetson-coke/*.jpg'):add(f,'coke','jetson')
for f in glob.glob(S+'image_classification_tensorflow/dataset/coca_cola/*'):add(f,'coke','vino')
for f in glob.glob(S+'image_classification_tensorflow/dataset/pepsi/*'):add(f,'other','vino')
other_pool=collections.defaultdict(list)
for cls in ['tin-can','bottle-plastic','bottle-glass','gym-bottle','cup-disposable','cup-handle','glass-mug','glass-normal','glass-wine']:
    for f in glob.glob(f'crops/{cls}/*.jpg'):
        if orig(f) in coke_orig:
            if cls in('tin-can','bottle-plastic','bottle-glass'):add(f,'coke','bev')
            continue
        other_pool[cls].append(f)
for cls,fs in other_pool.items():
    random.shuffle(fs)
    for f in fs[:150 if cls!='tin-can' else 300]:add(f,'other','bev')
for f in glob.glob(S+'GroceryStoreDataset/dataset/train/Packages/Juice/*/*.jpg')[:120]:add(f,'other','grocery')
bg=glob.glob('crops/bg/*.jpg');random.shuffle(bg)
for f in bg[:700]:add(f,'nothing','bev')
tn='/home/claude/cnn/trash/'
for f in glob.glob(tn+'*/cardboard/*.jpg')[:150]+glob.glob(tn+'*/paper/*.jpg')[:150]:add(f,'nothing','trashnet')
veg=glob.glob(S+'GroceryStoreDataset/dataset/train/Fruit/*/*/*.jpg')+glob.glob(S+'GroceryStoreDataset/dataset/train/Vegetables/*/*/*.jpg')
random.shuffle(veg)
for f in veg[:250]:add(f,'nothing','grocery')
# group-wise split: no original photo appears in both train and test
groups=sorted({g for _,_,g,_ in items});random.shuffle(groups)
test_groups=set(groups[:int(len(groups)*.2)])
ds=[dict(path=p,label=l,group=g,src=s,split='test' if g in test_groups else 'train') for p,l,g,s in items]
json.dump(ds,open('dataset.json','w'))
c=collections.Counter((d['label'],d['split']) for d in ds);print(sorted(c.items()))
print(collections.Counter((d['label'],d['src']) for d in ds))
