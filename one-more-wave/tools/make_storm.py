"""The storm map's sounds, made from the player's recording: python tools/make_storm.py  (needs numpy, scipy, ffmpeg)
src/sound/source/storm.mp3 -> src/sound/rain.ogg (a seamless, evenly levelled loop) and thunder1/2.ogg (each boom with its own rain taken out,
shortened, dying away from loud to quiet). The player approved exactly this sound; change it only when asked."""
import numpy as np, subprocess, wave
from scipy.signal import stft, istft, butter, sosfilt
from scipy.ndimage import uniform_filter1d, uniform_filter
import os, tempfile
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); S=tempfile.mkdtemp(); R=44100
subprocess.run(['ffmpeg','-v','error','-y','-i',os.path.join(ROOT,'src/sound/source/storm.mp3'),'-ac','2','-ar',str(R),S+'/full.wav'],check=True)
w=wave.open(S+'/full.wav'); x=(np.frombuffer(w.readframes(w.getnframes()),np.int16).reshape(-1,2)/32768).T
cut=lambda a,b:x[:,int(a*R):int(b*R)]
def join(parts,over=int(.8*R)):
    n=sum(p.shape[1]-over for p in parts); o=np.zeros((2,n)); at=0
    ramp=np.sin(np.linspace(0,1,over)*np.pi/2)
    for p in parts:
        k=np.ones(p.shape[1]); k[:over]=ramp; k[-over:]=ramp[::-1]
        for i in range(0,p.shape[1],1):
            pass
        idx=(at+np.arange(p.shape[1]))%n; np.add.at(o,(slice(None),idx),p*k); at+=p.shape[1]-over
    return o
rain=join([cut(.9,3.2),cut(13.7,17.4),cut(28.9,32.8)])
# even out: every band is held near its own usual strength, so nothing swells or hurries
n=rain.shape[1]; long=np.concatenate([rain[:,-R:],rain,rain[:,:R]],1)
_,_,Z=stft(long,R,nperseg=2048,noverlap=1536); P=np.abs(Z)**2
sm=uniform_filter1d(uniform_filter1d(P.sum(0),9,axis=0),40,axis=1)
g=np.clip(np.sqrt(np.median(sm,axis=1,keepdims=True)/(sm+1e-12)),.55,1.5)
_,y=istft(Z*g[None],R,nperseg=2048,noverlap=1536); rain=y[:,R:R+n]
T=3.2*np.sqrt((rain**2).mean()); rain=T*np.tanh(rain/T)          # single loud drops softened
noise=np.median(P,axis=2).mean(0)/np.log(2)
def clean(a,b):
    s=cut(a,b); _,_,Z=stft(s,R,nperseg=2048,noverlap=1536); p=uniform_filter(np.abs(Z)**2,(1,5,5))
    g=np.sqrt(np.clip(1-1.8*noise[None,:,None]/(p+1e-12),.0016,1)); g=uniform_filter(g,(1,5,3))
    f=np.linspace(0,R/2,Z.shape[1]); g=g/np.sqrt(1+(f/2500)**4)[None,:,None]
    _,y=istft(Z*g,R,nperseg=2048,noverlap=1536); y=y[:,:s.shape[1]]
    y=y[:,:int(6.8*R)]; t=np.arange(y.shape[1])/R
    # full for the crack and first roll, then it dies away the way thunder does far off: evenly in loudness, with the low rolls still in it
    k=np.minimum(1,t/.3)*10**(-np.clip((t-2.4)/4.4,0,1)**1.15*46/20); j=int(.6*R); k[-j:]*=np.linspace(1,0,j); return y*k
booms=[clean(3.2,10.2),clean(18.3,25.3)]
def save(name,a):
    a=np.clip(a,-1,1); o=wave.open(f'{S}/{name}.wav','w'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(R); o.writeframes((a.T*32767).astype(np.int16).tobytes()); o.close()
save('rain',rain); save('thunder1',booms[0]); save('thunder2',booms[1])
for n in ('rain','thunder1','thunder2'):
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{S}/{n}.wav','-map_metadata','-1','-fflags','+bitexact','-c:a','libvorbis','-q:a','9',os.path.join(ROOT,f'src/sound/{n}.ogg')],check=True)
