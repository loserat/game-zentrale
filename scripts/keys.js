'use strict'
// Each scoring game signs only its own receipts. The pet service needs public keys only.
const fs=require('node:fs')
const {generateKeyPairSync,createPublicKey}=require('node:crypto')
for(const game of ['sudoku','knueppel','blocksport','alien','quadro','flotte','bruno','paare','muehle']){
  const privateFile='/keys/'+game+'/.pony-private.pem'
  const publicFile='/keys/pets/.pony-'+game+'.pub'
  if(!fs.existsSync(privateFile)){
    if(fs.existsSync(publicFile))throw Error(game+': Privater Schlüssel fehlt. Sicherung prüfen.')
    const {privateKey}=generateKeyPairSync('ed25519')
    fs.writeFileSync(privateFile,privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'})
  }
  const key=createPublicKey(fs.readFileSync(privateFile)).export({format:'pem',type:'spki'})
  if(!fs.existsSync(publicFile))fs.writeFileSync(publicFile,key,{mode:0o600,flag:'wx'})
  if(fs.readFileSync(publicFile,'utf8')!==key)throw Error(game+': Futterkonto gehört zu einer anderen Installation.')
}
