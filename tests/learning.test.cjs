const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const context={window:{addEventListener(){}}};
vm.runInNewContext(readFileSync(require.resolve('../public/learning.js'),'utf8'),context);
test('Assessments require 80% and every safety question, including on review',()=>{
 const questions=Array.from({length:100},(_,i)=>({5:i===0||i===70}));
 const answers=count=>questions.map((_,i)=>i<count);
 assert.equal(context.skillPassed(answers(79),questions),false);
 assert.equal(context.skillPassed(answers(80),questions),true);
 const missedSafety=answers(96);
 missedSafety[70]=false;
 assert.equal(context.skillPassed(missedSafety,questions),false);
 assert.equal(context.skillPassed(answers(100).slice(0,99),questions),false);
});
