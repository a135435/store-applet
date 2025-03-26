export function previewDocumentByUrl(url: string) {
    return new Promise((resolve, reject) => {
        wx.downloadFile({
            url,
            success: function (res) {
                const filePath = res.tempFilePath
                wx.openDocument({
                    filePath: filePath,
                    success: function (res) {
                        resolve(true)
                    },
                    fail: function (res) {
                        reject(res)
                    }
                })
            },
            fail: function (res) {
                reject(res)
            }
        })
    })
}

export function transformMinioSrc(){
    
}