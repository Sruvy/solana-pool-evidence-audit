export const HARD_STOP=Date.parse('2026-12-31T00:00:00Z');
const DAY=86400000;
// To be evaluated before reading/rendering any real exhibit input at a host.
// This module changes no hosting configuration and does not activate a route.
export function archivedResponsePolicy(policy,now=Date.now(),artifactSha=null) {
  const p=policy??{};
  const allowed=Number.isSafeInteger(now)&&Number.isSafeInteger(p.receiptAt)&&Number.isSafeInteger(p.expiry)&&
    p.ownerApproved===true&&p.displayScope==='limited-dated-event-exhibit'&&p.grantState==='active'&&p.revoked===false&&
    Number.isSafeInteger(p.enabledAt)&&now>=p.enabledAt&&now>=p.receiptAt&&now<Math.min(HARD_STOP,p.expiry,p.receiptAt+DAY)&&
    /^[a-f0-9]{64}$/.test(p.allowlistSha??'')&&artifactSha===p.allowlistSha;
  return {serveArchivedBytes:allowed,cacheControl:'no-store',separateFixtureLink:!allowed};
}
