require('module-alias/register');
const { exec } = require('child_process'); 

const {cleanupByDirectory,coverFileContentByPath} = require("./fileUtils.js")


const Prebuild_Directory = './scripts/preBuild'
const Mp_Project_Directory = './src'

function execPromise(command){
    return new Promise((resolve,reject)=>{
        exec(command, (error, stdout, stderr) => {
            if (error) {
                reject(`${command} exec error: ${error}`);
            }
            if(stdout){
                console.log(`${command} stdout: ${stdout}`);
                resolve(stdout)
            }
            else if(stderr){
                reject(`${command} stderr: ${stderr}`)
            }
        });
    })
}
(async()=>{
    try{
        await cleanupByDirectory(Prebuild_Directory)
        await execPromise('npx tsc --project pre_build_tsconfig.json')
        const {prodConfig} = require("./preBuild/src/config/pagesConfig.js")
        console.log(prodConfig);
        await coverFileContentByPath(`${Mp_Project_Directory}/pages.json`,JSON.stringify(prodConfig))
    }
    catch(e){
        console.log(e);
    }
})()


//npx tsc --project pre_build_tsconfig.json
//node ./scripts/build.js



