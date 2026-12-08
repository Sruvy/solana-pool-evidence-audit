import {constants} from 'node:fs';
import {lstat,open} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {verify,createPublicKey} from 'node:crypto';
// Only installed on a dedicated Node origin after owner release approval.
export async function protectedDirectory(path){
 if(!isAbsolute(path))throw Error('protected directory must be absolute');
 const d=await lstat(path);
 if(!d.isDirectory()||d.isSymbolicLink()||d.uid!==process.getuid()||(d.mode&0o077)!==0)throw Error('unsafe protected directory');
 return async (name,max)=>{
  if(!/^[a-z][a-z0-9.-]{0,100}$/.test(name)||name.includes('..'))throw Error('invalid file');
  const f=await open(join(path,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
   const s=await f.stat();
   if(!s.isFile()||s.nlink!==1||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size<1||s.size>max)throw Error('unsafe file');
   const bytes=Buffer.alloc(s.size+1);let total=0;
   while(total<bytes.length){
    const r=await f.read(bytes,total,bytes.length-total,total);
    if(r.bytesRead===0)break;
    total+=r.bytesRead;
   }
   if(total!==s.size)throw Error('unstable file');
   return bytes.subarray(0,total);
  }finally{await f.close();}
 };
}
export function signedPolicy(input,publicKeyPem){
 const key=createPublicKey(publicKeyPem);
 if(key.asymmetricKeyType!=='ed25519')throw Error('expected Ed25519 authority');
 return async ()=>{
  try{
   const bytes=await input('grant-allowlist.signed',16384);
   const fields=JSON.parse(bytes.toString('utf8'));
   if(!fields||Object.keys(fields).sort().join()!=='body,signature')return null;
   const clean=v=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v);
   if(!clean(fields.body)||!clean(fields.signature))return null;
   const payload=Buffer.from(fields.body,'base64url'), signature=Buffer.from(fields.signature,'base64url');
   if(signature.length!==64||!verify(null,payload,key,signature))return null;
   return JSON.parse(payload.toString('utf8'));
  }catch{return null;}
 };
}
