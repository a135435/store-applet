export function getLoginCode():Promise<string>{
    return new Promise((resolve,reject)=>{
        wx.login({
            success: (res) => {
                resolve(res.code)
            },
            fail:(err)=>{
                reject(err)
            }
    
        })
    })
}