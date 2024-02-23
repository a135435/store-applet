// import CryptoJS from 'crypto-js'
const SECRET_KEY = 'jtsoft14759637896541'
import AES from "crypto-js/aes"
import CORE from "crypto-js/core"
// 加密函數
function encryption(word) {
  const key = CORE.enc.Utf8.parse(SECRET_KEY);
  const iv = key;
  let enc = ''
  if (typeof word === 'string') {
    enc = AES.encrypt(word, key, {
      iv,
      mode: CORE.mode.CBC,
      padding: CORE.pad.Pkcs7
    })
  } else if (typeof word === 'object') {
    let data = JSON.stringify(word)
    enc = AES.encrypt(data, key, {
      iv,
      mode: CORE.mode.CBC,
      padding: CORE.pad.Pkcs7
    })
  }
  let encResult = enc.toString()
  return encResult
}
// 解密函數
function decryption(word) {
  const key = CORE.enc.Utf8.parse(SECRET_KEY);
  const iv = key;
  let dec = AES.decrypt(word, key, {
    iv,
    mode: CORE.mode.CBC,
    padding: CORE.pad.Pkcs7
  })
  let decData = dec.toString(CORE.enc.Utf8);
  return decData
}
export {
  decryption,
  encryption
}