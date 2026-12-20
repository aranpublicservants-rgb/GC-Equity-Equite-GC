#!/usr/bin/env python3
"""Detached Health only. Usage: adapter.py retained.html generated.html reviewed-keys.json > candidate.html.
Keys are explicit [locale, h2-id, exact rendered caption text] triples; empty keys are refused.
"""
import sys, json, re, html
from pathlib import Path
def fail(msg): raise ValueError(msg)
old,new=[Path(p).read_bytes() for p in sys.argv[1:3]]
keys=[tuple(k) for k in json.loads(Path(sys.argv[3]).read_text())]
if not keys or any(len(k)!=3 or k[0] not in ('en','fr') for k in keys) or len(keys)!=len(set(keys)):
 fail('Empty, invalid, or duplicate reviewed table keys')
def index(b):
 out={}
 lang=None; heading=None
 pat=rb'<div id="lang-(en|fr)"[^>]*>|<h2\b[^>]*\bid="([^"]+)"[^>]*>|<table(?=[\s>])[^>]*>[\s\S]*?</table>'
 for m in re.finditer(pat,b):
  if m[1]: lang=m[1].decode(); heading=None; continue
  if m[2]: heading=m[2].decode(); continue
  c=re.findall(rb'<caption\b[^>]*>([\s\S]*?)</caption>',m[0])
  if len(c)!=1: continue
  key=(lang,heading,html.unescape(re.sub(rb'<[^>]+>',b'',c[0]).decode()).strip())
  out.setdefault(key,[]).append(m.span())
 return out
a,b=index(old),index(new)
edits=[]
for k in keys:
 if len(a.get(k,[]))!=1 or len(b.get(k,[]))!=1: fail(('missing/ambiguous scope key',k))
 x,y=a[k][0]; u,v=b[k][0]
 # Preserve table element IDs/classes and prevent copying an unrelated format.
 if old[x:y].split(b'>',1)[0]!=new[u:v].split(b'>',1)[0]: fail(('table opening changed',k))
 edits.append((x,y,new[u:v]))
out=old
for x,y,t in sorted(edits,reverse=True): out=out[:x]+t+out[y:]
def scope(b):
 return {k:len(v) for k,v in index(b).items()}
if scope(out)!=scope(old) or len(re.findall(rb'<table(?=[\s>])',old))!=34 or len(re.findall(rb'<table(?=[\s>])',out))!=34:
 fail('Health table count or scoped keys changed')
for pattern in (rb'\bid="[^"]+"',rb'\bhref="[^"]+"',rb'<script\b[^>]*\bsrc="[^"]+"[^>]*>'):
 if re.findall(pattern,out)!=re.findall(pattern,old): fail(('links, bookmarks or scripts changed',pattern))
for url in (b'../assets/department-asian-staffing.js?v=20261205-2',b'../gc-shared-shell.js?v=20261127-2'):
 if out.count(b'src="'+url+b'"')!=1: fail(('lost/duplicate Health script',url))
sys.stdout.buffer.write(out)
