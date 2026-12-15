import sys
sys.argv=['x']
exec(open('/Users/sez/git/fib-o-matic/tests/gen_ref.py').read().split('# 1)')[0])  # stubs only
sys.path.insert(0,'/Users/sez/git/pyMPSG/src')
from pyMPSG.streamgenerator import StreamGenerator
from pyMPSG.setup import Setup
from pyMPSG import depthmapper, pointscanner
machine = Setup(mu=7.5e-6, I_B=9.4, ds=0.1, zoom=3500)
for tag, dm, dz in [('circle', depthmapper.Circle(r=5, depth=1, setup=machine), 0.05),
                    ('cone',   depthmapper.Cone(c_t=1, c_r=2, depth=0.8, r_i=0, setup=machine), 0.1)]:
    ps = pointscanner.Spiral(radius=dm.r_o, inside_out=True, setup=machine)
    sg = StreamGenerator(pointscanner=ps, depthmapper=dm, setup=machine, layer_thickness=dz)
    sg.ensure_run()
    with open(f'/Users/sez/git/fib-o-matic/tests/ref/{tag}_instr.csv','w') as f:
        for x,y,d,sz in sg.list_of_instructions:
            f.write(f'{x},{y},{d},{sz}\n')
    print(tag, len(sg.list_of_instructions))
