import sys, os
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
flask = im.crop((96, 22, 416, 342))  # flask without the wordmark

def tile(size, pad=0.10, radius=0.18, bg=(255,255,255,255)):
    c = Image.new("RGBA", (size, size), (0,0,0,0))
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0,0,size-1,size-1], radius=int(size*radius), fill=255)
    c.paste(Image.new("RGBA",(size,size),bg), (0,0), m)
    inner = int(size*(1-2*pad))
    f = flask.resize((inner, inner), Image.LANCZOS)
    c.alpha_composite(f, ((size-inner)//2, (size-inner)//2))
    return c

def wide(w, h, logo_src=None):
    c = Image.new("RGBA", (w, h), (255,255,255,255))
    full = im.resize((int(h*0.95), int(h*0.95)), Image.LANCZOS)
    c.alpha_composite(full, ((w-full.width)//2, (h-full.height)//2))
    return c

os.makedirs(out+"/icons", exist_ok=True); os.makedirs(out+"/msix/Assets", exist_ok=True)
big = tile(512)
big.save(out+"/icons/icon.png")
big.save(out+"/icons/icon.ico", sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
A = out+"/msix/Assets/"
for scale in (100, 200, 400):
    k = scale/100
    tile(int(44*k), pad=0.04).save(A+f"Square44x44Logo.scale-{scale}.png")
    tile(int(150*k)).save(A+f"Square150x150Logo.scale-{scale}.png")
    tile(int(50*k), pad=0.04).save(A+f"StoreLogo.scale-{scale}.png")
    tile(int(71*k)).save(A+f"Square71x71Logo.scale-{scale}.png")
    tile(int(310*k)).save(A+f"Square310x310Logo.scale-{scale}.png")
    wide(int(310*k), int(150*k)).save(A+f"Wide310x150Logo.scale-{scale}.png")
    wide(int(620*k), int(300*k)).save(A+f"SplashScreen.scale-{scale}.png")
for s in (16, 24, 32, 48, 256):
    t = tile(s, pad=0.02, radius=0.2)
    t.save(A+f"Square44x44Logo.targetsize-{s}.png")
    t.save(A+f"Square44x44Logo.targetsize-{s}_altform-unplated.png")
    t.save(A+f"Square44x44Logo.targetsize-{s}_altform-lightunplated.png")
# store listing logo 300x300 (Partner Center "1:1 app tile icon")
tile(300).save(out+"/msix/store-logo-300.png")
print("done")
