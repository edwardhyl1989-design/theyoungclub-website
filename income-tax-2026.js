/* 2026 federal/California resident planning estimate; not a withholding calculator. */
(function(root){
'use strict';
const positive=x=>Math.max(0,Number(x)||0);
const fedRates=[.10,.12,.22,.24,.32,.35,.37], caRates=[.01,.02,.04,.06,.08,.093,.103,.113,.123];
const brackets={
single:{fed:[12400,50400,105700,201775,256225,640600,Infinity],standard:16100,ca:[11456,27157,42861,59498,75197,384109,460927,768213,Infinity],caStandard:5900,med:200000,caPhase:252203},
joint:{fed:[24800,100800,211400,403550,512450,768700,Infinity],standard:32200,ca:[22912,54314,85722,118996,150394,768218,921854,1536426,Infinity],caStandard:11800,med:250000,caPhase:504411},
separate:{fed:[12400,50400,105700,201775,256225,384350,Infinity],standard:16100,ca:[11456,27157,42861,59498,75197,384109,460927,768213,Infinity],caStandard:5900,med:125000,caPhase:252203},
head:{fed:[17700,67450,105700,201750,256200,640600,Infinity],standard:24150,ca:[22927,54316,70018,86654,102356,522385,626864,1044771,Infinity],caStandard:11800,med:200000,caPhase:378310}
};
function progressive(income,limits,rates){let total=0,prior=0,marginal=0;for(let i=0;i<limits.length&&income>prior;i++){total+=Math.min(income-prior,limits[i]-prior)*rates[i];marginal=rates[i];prior=limits[i];}return {total,marginal};}
function estimate(p={}){
 const filing=brackets[p.filing]?p.filing:'joint', b=brackets[filing], joint=filing==='joint', op=positive(p.opGross), hh=positive(p.hhGross), spouse=joint?positive(p.spouseWages):0, children=Math.floor(positive(p.children)), mileage=positive(p.mileageDeduction), other=positive(p.otherDeduction), vehicle=positive(p.vehicleCost), nonTax=positive(p.nonTax);
 const profit=Math.max(0,hh-mileage-other), seBase=profit*.9235, ss= Math.min(op,184500)*.062, medicare=op*.0145, sdi=op*.013;
 const se=seBase>=400?Math.min(seBase,Math.max(0,184500-op))*.124+seBase*.029:0;
 const adjustedHH=Math.max(0,profit-se/2), ownAGI=op+adjustedHH, householdAGI=ownAGI+spouse, ownShare=householdAGI?ownAGI/householdAGI:0, hhShare=ownAGI?adjustedHH/ownAGI:0;
 const fedTaxable=Math.max(0,householdAGI-b.standard), caTaxable=Math.max(0,householdAGI-b.caStandard), federal=progressive(fedTaxable,b.fed,fedRates), ca=progressive(caTaxable,b.ca,caRates);
 const childCredit=Math.min(federal.total,Math.max(0,2200*children-50*Math.ceil(Math.max(0,householdAGI-(joint?400000:200000))/1000)));
 // Conservative high-income phase-out proxy uses prior published AGI thresholds.
 const caCredit=Math.min(ca.total,Math.max(0,(joint?316:158)+491*children-(joint?12:6)*Math.ceil(Math.max(0,householdAGI-b.caPhase)/(filing==='separate'?1250:2500))));
 const federalTax=(federal.total-childCredit)*ownShare, caTax=(Math.max(0,ca.total-caCredit)+Math.max(0,caTaxable-1000000)*.01)*ownShare;
 const medBase=op+spouse+(seBase>=400?seBase:0), addMed=Math.max(0,medBase-b.med)*.009, opAdd=medBase?addMed*op/medBase:0, hhAdd=medBase&&seBase>=400?addMed*seBase/medBase:0;
 const incomeTax=federalTax+caTax, opTax=incomeTax*(1-hhShare)+ss+medicare+sdi+opAdd, hhTax=incomeTax*hhShare+se+hhAdd, tax=opTax+hhTax, opNet=op-opTax-nonTax, hhNet=hh-hhTax-vehicle-other;
 const spouseNonTax=joint?positive(p.spouseNonTax):0, spouseTax=joint?(federal.total-childCredit+Math.max(0,ca.total-caCredit)+Math.max(0,caTaxable-1000000)*.01)*(1-ownShare)+Math.min(spouse,184500)*.062+spouse*.0145+spouse*.013+(medBase?addMed*spouse/medBase:0):0;
 const spouseNet=spouse-spouseTax-spouseNonTax, householdGross=op+hh+spouse, householdTax=tax+spouseTax, householdNet=opNet+hhNet+spouseNet;
 return {joint,ownGross:op+hh,spouseGross:spouse,spouseTax,spouseNet,spouseNonTax,householdGross,householdTax,householdNet,opTax,hhTax,tax,opNet,hhNet,net:opNet+hhNet,netRetention:op+hh?(opNet+hhNet)/(op+hh):0,federalTax,caTax,ss,medicare,sdi,se,additionalMedicare:opAdd+hhAdd,nonTax,profit,householdAGI,fedTaxable,caTaxable,federalMarginal:federal.marginal,caMarginal:ca.marginal,childCredit:childCredit*ownShare,caCredit:caCredit*ownShare};
}
const api={estimate,progressive};
if(typeof module==='object'&&module.exports)module.exports=api;else root.IncomeTax2026=api;
})(typeof globalThis==='undefined'?window:globalThis);
