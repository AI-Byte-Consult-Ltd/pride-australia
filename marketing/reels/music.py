# python3 music.py out.wav <seconds> <seed>   original soundtrack: warm chords, plucked notes and a soft 104 bpm beat
import sys, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
out, sec, seed = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
sr = 44100; r = np.random.default_rng(seed); N = int(sr*sec); t = np.arange(N)/sr; beat = 60/104
f = lambda n: 440*2**((n-69)/12)
SETS = [[[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62]], [[48,55,64,67],[45,57,60,64],[41,57,60,65],[43,55,59,62]], [[41,57,60,64],[43,55,59,62],[45,57,60,64],[48,55,60,64]]]
ch = SETS[seed % 3]; tr = [0, 2, -2, 3][seed % 4]; pad = np.zeros(N); pluck = np.zeros(N); drum = np.zeros(N)
def add(buf, at, x):
    a = int(at*sr); b = min(N, a+len(x))
    if a < N: buf[a:b] += x[:b-a]
bar = 4*beat
for k in range(int(sec/bar)+1):
    c = [n+tr for n in ch[k % 4]]; m = int(sr*(bar+.3)); u = np.arange(m)/sr; env = np.interp(u, [0,.25,bar-.1,bar+.3], [0,1,.8,0])
    for i, n in enumerate(c):
        for d in (-6, 6):
            p = 2*np.pi*f(n)*2**(d/1200)*u
            add(pad, k*bar, env*(.17*np.sin(p) if i == 0 else .05*(2/np.pi)*np.arcsin(np.sin(p))))
    for s in range(8):
        if r.random() < .8:
            n = c[1+int(r.integers(3))]+12*int(r.integers(1,3)); u2 = np.arange(int(sr*.7))/sr
            add(pluck, k*bar+s*beat/2, .13*np.exp(-u2*7)*np.minimum(u2/.004,1)*(np.sin(2*np.pi*f(n)*u2)+.3*np.sin(4*np.pi*f(n)*u2)))
    for s in range(4):
        u3 = np.arange(int(sr*.28))/sr; add(drum, (k*4+s)*beat, .42*np.exp(-u3*16)*np.sin(2*np.pi*(48*u3+5*(1-np.exp(-u3*30)))))
        u4 = np.arange(int(sr*.06))/sr; h = sosfilt(butter(2, 7000, 'high', fs=sr, output='sos'), r.normal(size=len(u4))); add(drum, (k*4+s+.5)*beat, .045*np.exp(-u4*70)*h)
pad = sosfilt(butter(2, 1800, fs=sr, output='sos'), pad); L = int(sr*1.6); st = []
for c in (0, 1):
    ir = r.uniform(-1, 1, L)*(1-np.arange(L)/L)**3; st.append(pad+pluck+drum+.35*fftconvolve(pad*.4+pluck, ir/np.sqrt((ir**2).sum()))[:N])
x = np.array(st)*np.interp(t, [0,.05,sec-1.1,sec], [0,1,1,0]); x = np.tanh(1.2*x/np.abs(x).max())
wavfile.write(out, sr, (x.T/np.abs(x).max()*.8*32767).astype(np.int16))
