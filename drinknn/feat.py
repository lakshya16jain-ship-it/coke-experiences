"""Compute frame features for every ESC-50 clip once, cache to npz."""
import numpy as np, csv, wave, sys
from concurrent.futures import ProcessPoolExecutor
ROOT='ESC-50/'
rows=list(csv.DictReader(open(ROOT+'meta/esc50.csv')))

def read(fn):
    w=wave.open(ROOT+'audio/'+fn); sr=w.getframerate(); n=w.getnframes(); ch=w.getnchannels()
    x=np.frombuffer(w.readframes(n),dtype='<i2').astype(np.float32)/32768
    if ch>1: x=x.reshape(-1,ch).mean(1)
    return x,sr

MEL=None
def melfb(sr,nfft=1024,n=40):
    def hz2m(f): return 2595*np.log10(1+f/700)
    def m2hz(m): return 700*(10**(m/2595)-1)
    pts=m2hz(np.linspace(hz2m(50),hz2m(sr/2),n+2)); bins=np.floor((nfft+1)*pts/sr).astype(int)
    fb=np.zeros((n,nfft//2+1))
    for i in range(n):
        a,b,c=bins[i],bins[i+1],bins[i+2]
        for k in range(a,b): fb[i,k]=(k-a)/max(1,b-a)
        for k in range(b,c): fb[i,k]=(c-k)/max(1,c-b)
    return fb

def frames(fn):
    x,sr=read(fn)
    N=int(round(sr*0.02)); H=N//2; K=(len(x)-N)//H
    idx=np.arange(N)[None,:]+H*np.arange(K)[:,None]
    F=x[idx]
    e=(F**2).sum(1); d=np.diff(F,axis=1); de=(d**2).sum(1)
    z=(np.signbit(F[:,1:])!=np.signbit(F[:,:-1])).sum(1)/N
    db=10*np.log10(e/N+1e-12); hf=de/(e+1e-12)
    # log-mel for learned baseline (1024 fft, 512 hop)
    global MEL
    if MEL is None: MEL=melfb(sr)
    Nf=1024; Hm=512; Km=(len(x)-Nf)//Hm
    im=np.arange(Nf)[None,:]+Hm*np.arange(Km)[:,None]
    S=np.abs(np.fft.rfft(x[im]*np.hanning(Nf),axis=1))**2
    lm=np.log(S@MEL.T+1e-10)
    return dict(db=db.astype(np.float32),hf=hf.astype(np.float32),z=z.astype(np.float32),t=(np.arange(K)*H/sr).astype(np.float32),lm=lm.astype(np.float32))

def job(r):
    f=frames(r['filename']); return r['filename'],f

if __name__=='__main__':
    out={}
    with ProcessPoolExecutor(2) as ex:
        for i,(fn,f) in enumerate(ex.map(job,rows,chunksize=20)):
            out[fn]=f
            if i%400==0: print(i,flush=True)
    np.save('feats.npy',out,allow_pickle=True); print('done')
