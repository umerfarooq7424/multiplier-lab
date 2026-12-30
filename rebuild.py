"""Household-level, design-weighted ACS multiplier engine. Run from the project root."""

import os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.csv as csv

from download_pums import STATES

WEIGHTS = ["WGTP"] + ["WGTP" + str(i) for i in range(1, 81)]
METRICS = [
    "residents",
    "children_5_17",
    "public_K12",
    "age0_4",
    "age5_17",
    "age18_34",
    "age35_44",
    "age45_54",
    "age55_64",
    "age65_74",
    "age75plus",
    "enrolled_K5",
    "enrolled_6_8",
    "enrolled_9_12",
    "public_K5",
    "public_6_8",
    "public_9_12",
]


def read(path, cols):
    with zipfile.ZipFile(path) as z:
        tables = []
        for name in z.namelist():
            if not name.lower().endswith(".csv"):
                continue
            with z.open(name) as f:
                t = csv.read_csv(
                    f,
                    read_options=csv.ReadOptions(use_threads=False),
                    convert_options=csv.ConvertOptions(
                        include_columns=cols,
                        column_types={
                            c: pa.string() if c == "SERIALNO" else pa.int32()
                            for c in cols
                        },
                    ),
                )
                tables.append(t)
    return pa.concat_tables(tables).to_pandas(split_blocks=True)


import re
groups=[(b,t,r) for b,t,rs in [(1,0,[2,3,4]),(2,0,[2,3]),(3,0,[1,2,3]),(4,1,[1,2,3]),(4,2,[1,2,3]),(5,1,[1,2,3]),(5,2,[1,2,3]),(0,1,[1,2,3,4]),(0,2,[1,2,3,4])] for r in rs]
def quant(v,w,nums,den):
 order=np.argsort(v)
 z=np.cumsum(w[order])*den
 targets=np.asarray(nums)*(z[-1]//den)
 lo=z.searchsorted(targets);hi=z.searchsorted(targets,side='right')
 return (v[order[lo]]+v[order[hi]])/2
def se(a):return np.sqrt(np.sum((a[...,1:]-a[...,0,None])**2,axis=-1)/20)
def calc(s,Y):
 h=read(Path(f'raw{Y}/csv_h{s}.zip'),'SERIALNO NP TYPEHUGQ BDSP TEN BLD YRBLT ADJHSG VALP GRNTP'.split()+WEIGHTS)
 h=h.loc[(h.TYPEHUGQ==1)&(h.NP>0)&(h.WGTP>0)&(h.TEN<=3)&h.BLD.between(2,9)&(h.BDSP<=5)].reset_index(drop=True)
 assert h.SERIALNO.is_unique
 pw=['PWGTP']+[f'PWGTP{i}' for i in range(1,81)]
 p=read(Path(f'raw{Y}/csv_p{s}.zip'),['SERIALNO','AGEP','SCH']+pw)
 ids=pd.Index(h.SERIALNO).get_indexer(p.SERIALNO)
 pos=np.where(ids>=0)[0]
 pos=pos[np.argsort(ids[pos],kind='stable')]
 u=ids[pos]
 assert np.array_equal(np.bincount(u),h.NP)
 start=np.cumsum(h.NP.to_numpy())-h.NP.to_numpy()
 age=p.AGEP.to_numpy()[pos];pub=p.SCH.to_numpy()[pos]==2
 w=p.PWGTP.to_numpy()[pos]
 child=(age>=5)&(age<=17)
 R=np.empty((len(h),3,81),np.int32)
 for j in range(0,81,9):
  v=p[pw[j:j+9]].to_numpy()[pos]
  R[:,0,j:j+9]=np.add.reduceat(v,start,axis=0)
  v[~child]=0;R[:,1,j:j+9]=np.add.reduceat(v,start,axis=0)
  v[~pub]=0;R[:,2,j:j+9]=np.add.reduceat(v,start,axis=0)
 del p,v
 W=np.ascontiguousarray(h[WEIGHTS],dtype=np.int32)
 yr=h.SERIALNO.str.slice(0,4).astype(int).to_numpy()
 assert sorted(set(yr))==list(range(Y-4,Y+1))
 def cnt(ok):return np.bincount(u[ok],weights=w[ok],minlength=len(h)).astype('int32')
 agebin=np.searchsorted([5,18,35,45,55,65,75],age,side='right')
 school=np.searchsorted([5,11,14,18],age,side='right')
 D=np.stack([cnt(agebin==i) for i in range(8)]+[cnt(school==i) for i in (1,2,3)]+[cnt((school==i)&pub) for i in (1,2,3)],axis=1)
 assert np.array_equal(D[:,:8].sum(axis=1),R[:,0,0]) and np.array_equal(D[:,1],R[:,1,0]) and np.array_equal(D[:,8:11].sum(axis=1),D[:,1]) and np.array_equal(D[:,11:].sum(axis=1),R[:,2,0])
 assert (D[:,11:]<=D[:,8:11]).all()
 def stats(ii):
  A=W[ii].sum(axis=0);P=R[ii].sum(axis=0);C=D[ii].sum(axis=0)
  n=int(A[0]);tot=P[:,0].tolist()
  if not n:return [0,0,0,0,0]+[None]*20
  rat=P[:,0]/n;err=np.hypot(se(P),rat*se(A))/n
  return [len(ii),n]+tot+rat.tolist()+(C/n).tolist()+[float(e) if x else None for x,e in zip(rat,err)]
 bld=np.array([0,6,1,2,3,3,4,4,4,5,6])[h.BLD.astype(int)]
 tenant=np.where(h.TEN<=2,1,2)
 beds=np.clip(h.BDSP.to_numpy(),1,4)
 value=np.where(tenant==2,h.GRNTP*110,h.VALP).astype(float)
 adj=value*h.ADJHSG.to_numpy()/1e6
 assert np.isfinite(adj).all()
 newer=(h.YRBLT>=2000).to_numpy()
 result=[]
 for k in [0,1]:
  L=[]
  for j,(b,t,r) in enumerate(groups):
   idx=np.flatnonzero(((bld==b) if b else True)&(beds==r)&((tenant==t) if t else True)&(newer if not k else True))
   bands=np.zeros(len(idx),int);annual={}
   for y in range(Y-4,Y+1):
    pos=np.flatnonzero(yr[idx]==y)
    if not len(pos):continue
    ii=idx[pos];val=value[ii]
    q=quant(val,W[ii,0],[1,2] if k else [1],3 if k else 2)
    bands[pos]=np.searchsorted(q,val,side='right' if k else 'left')
    annual[y]=q.tolist()
   def cuts(v,q,d):
    return [None]*len(q) if not len(idx) else (1000*np.floor(quant(v[idx],W[idx,0],q,d)/1000+.5)).astype(int).tolist()
   historic=cuts(adj,[33,67],100) if k else cuts(value,[1],2)
   adjusted=cuts(adj,[1,2],3) if k else cuts(adj,[1],2)
   rows=[stats(idx)]+[stats(idx[bands==i]) for i in range(2+k)]
   assert np.array_equal(rows[0][:5],np.sum([row[:5] for row in rows[1:]],axis=0))
   L.append(dict(cuts=historic,adjusted=adjusted,annual=annual,rows=rows))
  result.append(L)
 Path(f'data/{s}{Y}.json').write_text(json.dumps(result,allow_nan=False))
 print(s,Y,len(h),len(u),flush=True)
if __name__=='__main__':
 Path("data").mkdir(exist_ok=True)
 calc(sys.argv[1],int(sys.argv[2]))
