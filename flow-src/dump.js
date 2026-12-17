const fs=require('fs');const src=fs.readFileSync(__dirname+'/wd-engine.js','utf8');const cut=src.indexOf('/* Wayne DEXA results tool: shared prototype logic');const core=src.slice(0,cut);
const m={exports:{}};new Function('module',core)(m);const X=m.exports;module.exports=X;
