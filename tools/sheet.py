import sys; from PIL import Image
a=[Image.open(f'g-{n}.png').convert('RGB') for n in sys.argv[2:]]; w,h=a[0].size; c=2; r=(len(a)+1)//2; s=Image.new('RGB',(w*c,h*r))
for i,q in enumerate(a): s.paste(q,(i%c*w,i//c*h))
s.save(sys.argv[1])
