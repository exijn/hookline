# After people.py: OUT/*.bin + *.jpg into client/public/char (PUB)
import base64,json,glob,shutil,os
O=os.environ.get('OUT','out');P=os.environ.get('PUB','client/public/char')
for f in glob.glob(O+'/*.bin'):
    n=os.path.basename(f)[:-4];json.dump([base64.b64encode(open(f,'rb').read()).decode()],open(f'{P}/{n}.json','w'));shutil.copy(f'{O}/{n}.jpg',f'{P}/{n}.jpg')
