import os,sys,json,zipfile
os.environ['TF_USE_LEGACY_KERAS']='1';os.environ['TF_CPP_MIN_LOG_LEVEL']='2'
import tf_keras as keras
import tensorflowjs as tfjs
src=sys.argv[1];out=sys.argv[2];res=json.load(open(sys.argv[3]))
m=keras.models.load_model(src,compile=False)
os.makedirs(out,exist_ok=True)
tfjs.converters.save_keras_model(m,out)
meta={'tfjsVersion':'4.22.0','modelName':'DrinkNN CNN','labels':res['labels'],'imageSize':224,
 'note':'MobileNet transfer learning on public GitHub photos; see model_card.md'}
json.dump(meta,open(out+'/metadata.json','w'),indent=1)
with zipfile.ZipFile(out+'.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in os.listdir(out):z.write(out+'/'+f,f)
print(os.listdir(out),sum(os.path.getsize(out+'/'+f) for f in os.listdir(out))//1024,'KB')
