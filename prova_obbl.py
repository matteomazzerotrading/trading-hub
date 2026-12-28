import subprocess
print(subprocess.run(['python','-I','scripts/obbligazioni.py'],capture_output=True,text=True)); print('JSON:'+open('obbligazioni.json').read())
