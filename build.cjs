const fs=require('fs'),assets={}
for(const file of fs.readdirSync('dist')){
 const type={png:'image/png',svg:'image/svg+xml',js:'application/javascript',html:'text/html; charset=utf-8',webmanifest:'application/manifest+json',css:'text/css'}[file.split('.').pop()]
 if(type)assets['/'+file]=[type,fs.readFileSync('dist/'+file).toString('base64')]
}
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker.mjs')+'\nconst assets='+JSON.stringify(assets))
