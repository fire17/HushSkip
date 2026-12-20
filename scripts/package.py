"""Run after build.py, with NSH, Go and the chosen target runtimes installed."""
import os,sys,subprocess as sp,pathlib,shutil
root=pathlib.Path(__file__).resolve().parents[1]
os.chdir(root)
dist=root/'dist'
def run(*args,**opts):
    sp.run(list(map(str,args)),check=True,**opts)
def go(osname,arch,dest):
    run('go','build','-trimpath','-ldflags=-s -w','-o',dest,'bridge/main.go',env={**os.environ,'GOOS':osname,'GOARCH':arch,'CGO_ENABLED':'0'})
for target in sys.argv[1:] or ['macos','windows','linux']:
    out=root/'out'/target
    run('nsh','package','desktop','--target',target,'-o',out)
    mac=target=='macos'
    base=out/('HushSkip.app' if mac else 'HushSkip')
    res=(base/'Contents'/'Resources' if mac else base)/'nsh'
    tools=res/'assets'/'@app'
    tools.mkdir(parents=True,exist_ok=True)
    shutil.copy(root/'NOTICE.txt',res)
    shutil.copy(root/'NSH-LICENSE.txt',res)
    if mac:
        runner=base/'Contents'/'MacOS'/'HushSkip'
        name='HushSkip-macOS.zip'
        if os.getenv('NSH_INTEL_RUNNER'):
            run('lipo','-create',runner,os.environ['NSH_INTEL_RUNNER'],'-output',runner)
            for arch in ['arm64','amd64']:go('darwin',arch,out/arch)
            run('lipo','-create',out/'arm64',out/'amd64','-output',tools/'bridge')
        else:go('darwin','arm64' if os.uname().machine=='arm64' else 'amd64',tools/'bridge')
        run('codesign','--force','--sign','-',tools/'bridge')
        run('codesign','--force','--deep','--sign','-',base)
        run('codesign','--verify','--deep','--strict',base)
        run('ditto','-c','-k','--keepParent',base,dist/name)
    else:
        go(target,'amd64',tools/('bridge.exe' if target=='windows' else 'bridge'))
        shutil.make_archive(str(dist/('HushSkip-Windows-x64' if target=='windows' else 'HushSkip-Linux-x64')),'zip' if target=='windows' else 'gztar',out,base.name)
