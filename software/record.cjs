/* Read a single LT3 record or a scan-only worksheet. Never silently discard
   an embedded reference during a blind test or replace it in a report. */
'use strict';
const fs=require('node:fs'),Sheets=require('./sheet.js');
module.exports=function readRecord(file){
  const text=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'');
  if(!/^LT-SHEET[,\t]/.test(text))return JSON.parse(text);
  const result=Sheets.parse(text);
  if(result.ref)throw Error('Use a scan-only worksheet. Keep the reference separate.');
  return result.scan;
};
