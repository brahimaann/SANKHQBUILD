import {gzipSync} from 'node:zlib'
import {readFileSync,readdirSync} from 'node:fs'
const assets=readdirSync('dist/assets').map(name=>'dist/assets/'+name)
const size=p=>gzipSync(readFileSync(p)).length
const js=assets.filter(p=>p.endsWith('.js')).reduce((sum,p)=>sum+size(p),0)
const shell=[...assets,'dist/index.html','dist/content.json','dist/manifest.webmanifest','dist/favicon.svg','dist/fonts/body.woff2','dist/fonts/michroma.woff2','dist/fonts/syncopate-700.woff2'].reduce((sum,p)=>sum+size(p),0)
console.log({js,shell})
if(js>200000||shell>=250000)throw Error('Console transfer budget exceeded')
