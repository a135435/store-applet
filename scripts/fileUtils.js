const fs = require('fs');
const path = require('path');

exports.cleanupByDirectory= (directory)=>{
  return new Promise((resolve,reject)=>{
    if(fs.existsSync(directory)){
      try{
        fs.rmdirSync(directory, { recursive: true })
        resolve(true)
      }
      catch(err){
        reject(`read directory error: ${err}`)
      }
    }
    else{
      resolve(true)
    }
  }) 
}
exports.coverFileContentByPath=(filePath,content)=>{
  return new Promise((resolve,reject)=>{
    try{
      const folderPath = path.dirname(filePath);
      // 确保目录存在
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }
      fs.writeFileSync(filePath, content, 'utf8');
      resolve(true)
    }
    catch(e){
      reject(`coverFileContentByPathError: ${e}`)
    }
    
  })

}




