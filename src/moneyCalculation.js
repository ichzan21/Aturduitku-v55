import {create,evaluateDependencies,addDependencies,subtractDependencies,multiplyDependencies,divideDependencies,unaryMinusDependencies,unaryPlusDependencies} from 'mathjs/number';

// Import only arithmetic. This engine is loaded when the calculator opens.
const math=create({evaluateDependencies,addDependencies,subtractDependencies,multiplyDependencies,divideDependencies,unaryMinusDependencies,unaryPlusDependencies});

export function calculateMoneyExpression(expression,digits=0) {
  const text=String(expression??'').replaceAll('\u00d7','*').replaceAll('\u00f7','/').replaceAll('\u2212','-').replaceAll(',','.').trim();
  if(!text||text.length>120||!/^[0-9.+*/()\s-]+$/.test(text)||/\*\*|\/\//.test(text))return {error:'invalid'};
  try {
    const raw=math.evaluate(text);
    if(typeof raw!=='number'||!Number.isFinite(raw))return {error:'zero_division'};
    const precision=Number.isInteger(digits)&&digits>=0&&digits<=3?digits:0;
    const factor=10**precision;
    const value=Math.round((raw+Math.sign(raw)*Number.EPSILON)*factor)/factor;
    if(!Number.isSafeInteger(Math.round(value*1000)))return {error:'too_large'};
    return {value:Object.is(value,-0)?0:value};
  }catch{return {error:'invalid'};}
}
