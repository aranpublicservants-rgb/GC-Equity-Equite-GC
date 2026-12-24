// Exact reviewed CTA public projection. Fail closed on stale/unreviewed source bytes.
export const CTA_SCOPE_SHA256='bfd962b43adf7a26239f69f4c07d0e6ca8e8bb06a314ff5c68feecf0cbaf267b';
export const CTA_SCOPE_VERSION='20261224-cta-scope-bfd962b43adf';
export const CTA_SCOPE_URL=new URL('../data/call-to-action-letters.json',import.meta.url);
CTA_SCOPE_URL.searchParams.set('v',CTA_SCOPE_VERSION);
export async function loadVerifiedCta(fetcher=globalThis.fetch) {
 const response=await fetcher(CTA_SCOPE_URL.href,{cache:'no-store',redirect:'error'});
 if(!response.ok)throw new Error('CTA source unavailable');
 if(response.redirected)throw new Error('CTA source redirect refused');
 const bytes=await response.arrayBuffer();
 if(!globalThis.crypto?.subtle)throw new Error('CTA source verification unavailable');
 const digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==CTA_SCOPE_SHA256)throw new Error('CTA source scope not verified');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
