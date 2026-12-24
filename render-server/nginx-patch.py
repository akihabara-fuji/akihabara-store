# Menyisipkan location /studio/api/ ke server block 443 pada config heyaipeople.
# Idempoten: kalau sudah ada, tidak mengubah apa pun.
import re,sys
p=sys.argv[1]
s=open(p).read()
if 'location /studio/api/' in s:
    print('location sudah ada, tidak diubah'); sys.exit(0)
block = (
"\n    location /studio/api/ {\n"
"        proxy_pass http://127.0.0.1:3105/;\n"
"        proxy_set_header Host $host;\n"
"        proxy_set_header X-Real-IP $remote_addr;\n"
"        proxy_read_timeout 300s;\n"
"        client_max_body_size 24m;\n"
"    }\n")
out=[];cur=[];depth=0;is443=False;inserted=False
for line in s.splitlines(keepends=True):
    cur.append(line)
    if depth==0 and re.search(r'^\s*server\s*\{', line):
        depth=1; is443=False; continue
    if depth>0:
        if 'listen' in line and '443' in line: is443=True
        depth += line.count('{') - line.count('}')
        if depth==0:
            if is443 and not inserted:
                cur.insert(len(cur)-1, block); inserted=True
            out.extend(cur); cur=[]
        continue
    out.extend(cur); cur=[]
out.extend(cur)
if not inserted:
    sys.exit('GAGAL: server block 443 tidak ketemu')
open(p,'w').write(''.join(out))
print('location /studio/api/ disisipkan')
