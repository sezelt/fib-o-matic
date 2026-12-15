import sys, types
# stub matplotlib + tabulate (only used for plotting/summary)
mpl=types.ModuleType('matplotlib'); plt=types.ModuleType('matplotlib.pyplot')
maxes=types.ModuleType('matplotlib.axes'); maxes_axes=types.ModuleType('matplotlib.axes._axes')
class Axes: pass
maxes_axes.Axes=Axes; maxes._axes=maxes_axes; mpl.pyplot=plt; mpl.axes=maxes
for k,v in [('matplotlib',mpl),('matplotlib.pyplot',plt),('matplotlib.axes',maxes),('matplotlib.axes._axes',maxes_axes)]:
    sys.modules[k]=v
tab=types.ModuleType('tabulate')
tab.tabulate=lambda *a,**k:''
sys.modules['tabulate']=tab

sys.path.insert(0,'/Users/sez/git/pyMPSG/src')
from pyMPSG.streamgenerator import StreamGenerator
from pyMPSG.setup import Setup
from pyMPSG import depthmapper, pointscanner
from pyMPSG.streamfile import Streamfile

# 1) README circle example
machine = Setup(mu=7.5e-6, I_B=9.4, ds=0.1, zoom=3500)
dm = depthmapper.Circle(r=5, depth=1, setup=machine)
ps = pointscanner.Spiral(radius=dm.r_o, inside_out=True, setup=machine)
sg = StreamGenerator(pointscanner=ps, depthmapper=dm, setup=machine, layer_thickness=0.05)
sf = Streamfile(sg); sf.write_file('/Users/sez/git/fib-o-matic/tests/ref/ref_circle')
print('circle N =', sg.get_number_of_instructions(), 't =', sg.format_total_time(),
      'deepest um =', sg.get_deepest_point(micrometres=True), 'layers =', sg.eff_layers)

# 2) cone with slopes
dm2 = depthmapper.Cone(c_t=1, c_r=2, depth=0.8, r_i=0, setup=machine)
ps2 = pointscanner.Spiral(radius=dm2.r_o, inside_out=True, setup=machine)
sg2 = StreamGenerator(pointscanner=ps2, depthmapper=dm2, setup=machine, layer_thickness=0.1)
sf2 = Streamfile(sg2); sf2.write_file('/Users/sez/git/fib-o-matic/tests/ref/ref_cone')
print('cone N =', sg2.get_number_of_instructions(), 't =', sg2.format_total_time(),
      'deepest um =', sg2.get_deepest_point(micrometres=True), 'layers =', sg2.eff_layers)

# 3) timeRes=50 variant of the circle (header ",50ns", reps)
m3 = Setup(mu=7.5e-6, I_B=9.4, ds=0.1, zoom=3500, time_res=50)
dm3 = depthmapper.Circle(r=3, depth=0.5, setup=m3)
ps3 = pointscanner.Spiral(radius=dm3.r_o, inside_out=True, setup=m3)
sg3 = StreamGenerator(pointscanner=ps3, depthmapper=dm3, setup=m3, layer_thickness=0.05)
sf3 = Streamfile(sg3); sf3.write_file('/Users/sez/git/fib-o-matic/tests/ref/ref_50ns')
print('50ns N =', sg3.get_number_of_instructions(), 'reps =', m3.repetitions)
